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

The matching public key is already configured in `src-tauri/tauri.conf.json`. Keep it unchanged for every future release.

## 4. Publish the first updater-enabled installer

After this updater is merged to `main`, GitHub Actions automatically builds the signed NSIS installer, creates `latest.json`, creates the matching version tag (currently `v0.1.3`), and publishes all assets as a GitHub Release. The first updater-enabled installer must be installed manually once.

Install this first updater-enabled version once. Subsequent releases can be checked and installed from the button inside ECO CONNECT.

## Future releases

For future desktop releases, increase `version` in `src-tauri/tauri.conf.json` and merge that change to `main`. The workflow automatically publishes the matching versioned release. Keep the same signing key and public key for every future release.
