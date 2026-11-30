#!/usr/bin/env node
/**
 * @vault/cli — Functional command-line interface communicating directly with the .vault REST API.
 *
 * Commands:
 *   node cli/vault.mjs login <email_or_handle> <password>
 *   node cli/vault.mjs env list <project>
 *   node cli/vault.mjs pull <project> <environment>
 *   node cli/vault.mjs push <project> <environment> KEY=VALUE [KEY2=VALUE2...]
 *   node cli/vault.mjs diff <project> <environment> <baseRev> <targetRev>
 *   node cli/vault.mjs rollback <project> <environment> <targetRev>
 */

import fs from "node:fs";
import path from "node:path";

const API_BASE = (
  process.env.VAULT_API_URL || "http://localhost:3000/api/v1"
).replace(/\/$/, "");
const SESSION_FILE = path.join(process.cwd(), ".vault-session.json");

function loadSession() {
  if (process.env.VAULT_TOKEN) {
    return {
      token: process.env.VAULT_TOKEN,
      actor: process.env.VAULT_USER || "",
    };
  }
  if (fs.existsSync(SESSION_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(SESSION_FILE, "utf8"));
    } catch {}
  }
  return { token: "", actor: process.env.VAULT_USER || "" };
}

async function apiRequest(endpoint, options = {}) {
  const session = loadSession();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (session.token) {
    headers["Authorization"] = `Bearer ${session.token}`;
  }
  if (session.actor) {
    headers["X-Vault-User"] = session.actor;
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error || body.detail || `HTTP ${res.status}`);
  }
  return body;
}

async function main() {
  const args = process.argv.slice(2);
  const cmd = args[0] || "help";

  if (cmd === "login") {
    const handle = args[1];
    const password = args[2];
    if (!handle || !password) {
      console.error("Usage: vault login <email_or_handle> <password>");
      process.exit(1);
    }
    const res = await apiRequest("/auth/session/", {
      method: "POST",
      body: JSON.stringify({ action: "login", email: handle, password }),
    });
    fs.writeFileSync(
      SESSION_FILE,
      JSON.stringify(
        { actor: res.user.handle, token: res.token || "" },
        null,
        2
      )
    );
    console.log(
      `✓ Signed in to .vault as @${res.user.handle} (${res.user.email})`
    );
    return;
  }

  if (cmd === "env" && args[1] === "list") {
    const project = args[2] || "quantiq-api";
    const res = await apiRequest(`/projects/${project}/`);
    console.log(
      `Environments for ${res.project.name} (active user: @${res.actor.handle}):`
    );
    for (const e of res.environments) {
      console.log(
        `  • ${e.slug.padEnd(14)} ${e.current_revision.padEnd(6)} (${
          e.variable_count
        } vars) [write: ${e.effective_permission.write_mode}]`
      );
    }
    return;
  }

  if (cmd === "pull") {
    const project = args[1] || "quantiq-api";
    const env = args[2] || "development";
    const res = await apiRequest(
      `/projects/${project}/environments/${env}/?reveal=true`
    );
    console.log(
      `✓ Pulled ${project}/${env} (${res.environment.current_revision}) — ${res.variables.length} variables:`
    );
    for (const v of res.variables) {
      console.log(`${v.key}=${v.value}`);
    }
    return;
  }

  if (cmd === "push") {
    const project = args[1] || "quantiq-api";
    const env = args[2] || "development";
    const pairs = args.slice(3);
    if (pairs.length === 0) {
      console.error("Usage: vault push <project> <env> KEY=VALUE [KEY2=VALUE2]");
      process.exit(1);
    }
    const current = await apiRequest(
      `/projects/${project}/environments/${env}/?reveal=true`
    );
    const varsMap = {};
    for (const v of current.variables) {
      varsMap[v.key] = v.value;
    }
    for (const pair of pairs) {
      const idx = pair.indexOf("=");
      if (idx > 0) {
        varsMap[pair.slice(0, idx).toUpperCase()] = pair.slice(idx + 1);
      }
    }
    const res = await apiRequest(`/projects/${project}/environments/${env}/`, {
      method: "POST",
      body: JSON.stringify({
        variables: varsMap,
        commit_message: `CLI push: updated ${pairs
          .map((p) => p.split("=")[0])
          .join(", ")}`,
      }),
    });
    console.log(`✓ ${res.message}`);
    return;
  }

  if (cmd === "diff") {
    const project = args[1] || "quantiq-api";
    const env = args[2] || "production";
    const base = args[3] || "10";
    const target = args[4] || "12";
    const res = await apiRequest(
      `/projects/${project}/environments/${env}/compare/?base=${base}&target=${target}`
    );
    console.log(
      `Diff for ${project}/${env} (${res.base_revision.label} → ${res.target_revision.label}):`
    );
    for (const d of res.diffs) {
      if (d.action !== "=") {
        console.log(`  ${d.action} ${d.key} (${d.status})`);
      }
    }
    return;
  }

  if (cmd === "rollback") {
    const project = args[1] || "quantiq-api";
    const env = args[2] || "production";
    const targetRev = Number(String(args[3] || "11").replace("v", ""));
    const res = await apiRequest(
      `/projects/${project}/environments/${env}/rollback/`,
      {
        method: "POST",
        body: JSON.stringify({ target_revision_number: targetRev }),
      }
    );
    console.log(`✓ ${res.message}`);
    return;
  }

  console.log(`@vault/cli — Secrets deserve version control.
Usage:
  node cli/vault.mjs login <email_or_handle> <password>
  node cli/vault.mjs env list <project>
  node cli/vault.mjs pull <project> <environment>
  node cli/vault.mjs push <project> <environment> KEY=VALUE
  node cli/vault.mjs diff <project> <environment> <baseRev> <targetRev>
  node cli/vault.mjs rollback <project> <environment> <targetRev>`);
}

main().catch((err) => {
  console.error(`! Error: ${err.message}`);
  process.exit(1);
});
