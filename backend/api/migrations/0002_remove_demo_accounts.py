from django.db import migrations


def remove_demo_accounts(apps, schema_editor):
    User = apps.get_model("api", "User")
    Workspace = apps.get_model("api", "Workspace")

    demo_emails = ["andrew@vault.dev", "kofi@vault.dev", "amara@vault.dev"]
    demo_handles = ["andrew", "kofi", "amara"]

    demo_users = User.objects.filter(
        email__in=demo_emails, handle__in=demo_handles
    )
    if demo_users.exists():
        Workspace.objects.filter(slug="andrew-workspace", owner__in=demo_users).delete()
        demo_users.delete()


class Migration(migrations.Migration):

    dependencies = [
        ("api", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(remove_demo_accounts, migrations.RunPython.noop),
    ]
