"""
.vault Envelope Encryption Engine (AES-256-GCM + KMS KEK Adapter + AAD + HMAC-SHA-256)
Never stores plaintext secrets in database columns.
"""

import base64
import hashlib
import hmac
import os
from dataclasses import dataclass
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

CURRENT_KEK_VERSION = os.environ.get("VAULT_KMS_KEY_VERSION", "kms-kek-v1")
IS_DEBUG = os.environ.get("DJANGO_DEBUG", "true").lower() == "true"


@dataclass
class EncryptedEnvelope:
    ciphertext: str  # base64 ciphertext (without tag)
    iv: str  # base64 12-byte GCM nonce
    auth_tag: str  # base64 16-byte GCM tag
    encrypted_dek: str  # base64 wrapped DEK ("iv.tag.ciphertext")
    kek_version: str  # e.g. "kms-kek-v1"
    aad_context: str  # "workspace_id:project_id:environment_id:variable_key"
    value_fingerprint: str  # keyed HMAC-SHA-256 hex digest (first 32 chars)


def _get_kms_kek(kek_version: str = CURRENT_KEK_VERSION) -> bytes:
    """
    Derives a 256-bit Key Encryption Key (KEK) from KMS master key configuration.
    Fails fast if VAULT_KMS_MASTER_KEY is missing in production (DJANGO_DEBUG=false).
    """
    configured_key = os.environ.get("VAULT_KMS_MASTER_KEY")
    if not configured_key and not IS_DEBUG:
        raise RuntimeError(
            "CRITICAL: VAULT_KMS_MASTER_KEY environment variable must be set in production."
        )
    root_material = (
        configured_key
        or "vault-django-kms-dev-adapter-master-key-do-not-use-in-prod-99a8b7"
    ).encode("utf-8")
    return hmac.new(
        root_material,
        f"vault:kms:kek:{kek_version}".encode("utf-8"),
        hashlib.sha256,
    ).digest()


def _get_fingerprint_hmac_key() -> bytes:
    configured_hmac = os.environ.get("VAULT_HMAC_FINGERPRINT_KEY") or os.environ.get(
        "VAULT_KMS_MASTER_KEY"
    )
    if not configured_hmac and not IS_DEBUG:
        raise RuntimeError(
            "CRITICAL: VAULT_HMAC_FINGERPRINT_KEY environment variable must be set in production."
        )
    root_material = (
        configured_hmac
        or "vault-django-hmac-fingerprint-dev-secret-key-88c7d6"
    ).encode("utf-8")
    return hmac.new(
        root_material,
        b"vault:hmac:fingerprint:v1",
        hashlib.sha256,
    ).digest()


def build_aad_context(
    workspace_id: str, project_id: str, environment_id: str, variable_key: str
) -> str:
    return f"{workspace_id}:{project_id}:{environment_id}:{variable_key}"


def compute_value_fingerprint(variable_key: str, plaintext: str) -> str:
    """
    Computes a keyed HMAC-SHA-256 fingerprint of a secret value bound to its key.
    Allows revision diffs and cross-environment drift detection without decrypting secrets.
    """
    digest = hmac.new(
        _get_fingerprint_hmac_key(),
        f"{variable_key}={plaintext}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return digest[:32]


def wrap_dek(dek: bytes, kek_version: str, aad_context: str) -> str:
    kek = _get_kms_kek(kek_version)
    wrap_iv = os.urandom(12)
    aesgcm = AESGCM(kek)
    aad_bytes = f"dek-wrap:{kek_version}:{aad_context}".encode("utf-8")
    ct_with_tag = aesgcm.encrypt(wrap_iv, dek, aad_bytes)
    ct, tag = ct_with_tag[:-16], ct_with_tag[-16:]
    return ".".join(
        [
            base64.b64encode(wrap_iv).decode("ascii"),
            base64.b64encode(tag).decode("ascii"),
            base64.b64encode(ct).decode("ascii"),
        ]
    )


def unwrap_dek(encrypted_dek: str, kek_version: str, aad_context: str) -> bytes:
    parts = encrypted_dek.split(".")
    if len(parts) != 3:
        raise ValueError("Invalid wrapped DEK format")
    wrap_iv = base64.b64decode(parts[0])
    tag = base64.b64decode(parts[1])
    ct = base64.b64decode(parts[2])
    kek = _get_kms_kek(kek_version)
    aesgcm = AESGCM(kek)
    aad_bytes = f"dek-wrap:{kek_version}:{aad_context}".encode("utf-8")
    return aesgcm.decrypt(wrap_iv, ct + tag, aad_bytes)


def encrypt_secret_envelope(
    plaintext: str,
    workspace_id: str,
    project_id: str,
    environment_id: str,
    variable_key: str,
    kek_version: str = CURRENT_KEK_VERSION,
) -> EncryptedEnvelope:
    aad_context = build_aad_context(
        str(workspace_id), str(project_id), str(environment_id), variable_key
    )
    dek = os.urandom(32)  # 256-bit random Data Encryption Key
    iv = os.urandom(12)  # 96-bit GCM nonce

    aesgcm = AESGCM(dek)
    ct_with_tag = aesgcm.encrypt(
        iv, plaintext.encode("utf-8"), aad_context.encode("utf-8")
    )
    ciphertext = ct_with_tag[:-16]
    auth_tag = ct_with_tag[-16:]

    encrypted_dek = wrap_dek(dek, kek_version, aad_context)

    return EncryptedEnvelope(
        ciphertext=base64.b64encode(ciphertext).decode("ascii"),
        iv=base64.b64encode(iv).decode("ascii"),
        auth_tag=base64.b64encode(auth_tag).decode("ascii"),
        encrypted_dek=encrypted_dek,
        kek_version=kek_version,
        aad_context=aad_context,
        value_fingerprint=compute_value_fingerprint(variable_key, plaintext),
    )


def decrypt_secret_envelope(
    ciphertext_b64: str,
    iv_b64: str,
    auth_tag_b64: str,
    encrypted_dek: str,
    kek_version: str,
    stored_aad_context: str,
    workspace_id: str,
    project_id: str,
    environment_id: str,
    variable_key: str,
) -> str:
    expected_aad = build_aad_context(
        str(workspace_id), str(project_id), str(environment_id), variable_key
    )
    if stored_aad_context != expected_aad:
        raise ValueError(
            "Envelope AAD context mismatch: cross-tenant or cross-environment tampering detected."
        )

    dek = unwrap_dek(encrypted_dek, kek_version, expected_aad)
    iv = base64.b64decode(iv_b64)
    ciphertext = base64.b64decode(ciphertext_b64)
    auth_tag = base64.b64decode(auth_tag_b64)

    aesgcm = AESGCM(dek)
    decrypted = aesgcm.decrypt(
        iv, ciphertext + auth_tag, expected_aad.encode("utf-8")
    )
    return decrypted.decode("utf-8")


def rewrap_envelope_kek(
    encrypted_dek: str,
    old_kek_version: str,
    new_kek_version: str,
    aad_context: str,
) -> str:
    dek = unwrap_dek(encrypted_dek, old_kek_version, aad_context)
    return wrap_dek(dek, new_kek_version, aad_context)
