# ECO CONNECT desktop updater setup

This is a one-time signing setup. The updater verifies every Windows update using the same private signing key; never change or publish that key.

## 1. Generate the signing key once

In the repository Codespaces terminal, run:

```bash
npx tauri signer generate -w ~/.tauri/eco-connect.key
```

Choose a strong password and keep it safe. The command prints a public key and writes a private key file.

## 2. Add the GitHub Actions secrets

In the GitHub repository, open Settings → Secrets and variables → Actions → New repository secret.

Add:
- `TAURI_SIGNING_PRIVATE_KEY`: the complete contents of `~/.tauri/eco-connect.key`.
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: the password chosen above.
- `VITE_SUPABASE_ANON_KEY`: the existing Supabase publishable/anon key used by the Windows build.

Never put the private key or its password in a source file, commit, issue, or chat.

## 3. Configure the public key

Replace `PUBLIC_KEY_WILL_BE_ADDED_AFTER_SIGNING_KEY_SETUP` in `src-tauri/tauri.conf.json` with the exact public key printed by the signer command. The public key is safe to commit.

## 4. Publish the first updater-enabled installer

After the public key is committed and the GitHub secrets are set, publish tag `v0.1.3`. The workflow builds the NSIS installer, signs the updater archive, creates `latest.json`, and publishes all assets as a GitHub Release.

Install this first updater-enabled version once. Subsequent releases can be checked and installed from the button inside ECO CONNECT.

## Future releases

Increase `version` in `src-tauri/tauri.conf.json`, commit the application changes, and push a matching tag (for example `v0.1.4`). Keep the same signing key and public key for every future release.
