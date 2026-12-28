---
description: Remove the PoC files, the client sites, the MEDfl app and everything they installed.
---

# 3. Uninstall and clean up

This page removes what the Getting Started PoC put on your computers. Choose how far you want to go:

| You want to... | Follow |
| --- | --- |
| Keep the MEDfl app, remove only the **PoC files** | [Part 1](#part-1-remove-the-poc-files-only) |
| Remove the **client sites** (`client-1`, `client-2`) | [Part 2](#part-2-remove-the-client-sites) |
| Remove the **MEDfl app** and its components (Python, MongoDB) | [Part 3](#part-3-remove-the-medfl-app) |
| Undo the **coordinator** changes and remove **Tailscale** | [Part 4](#part-4-undo-the-coordinator-setup-and-remove-tailscale) |

For a complete clean-up, follow the four parts in order: Machine B needs only Part 2 and Part 4.

{% hint style="danger" %}
**Deleting is permanent.** Before you start, copy what you want to keep to another folder: saved results (`.medflres`), saved models (`.medflmodel`), scenes (`.fl`) and your own data files.
{% endhint %}

{% hint style="info" %}
**Close the MEDfl app first**, and close the window of every site. Files that are in use cannot be deleted, especially on Windows.
{% endhint %}

---

## Part 1. Remove the PoC files only

Do this on **Machine A** (the computer with the MEDfl app). The app stays installed and your other work is kept.

In your workspace, delete:

| What | Where |
| --- | --- |
| The PoC data | `DATA/getting_started_poc/` |
| The scenes | `EXPERIMENTS/FL/Sceans/` (the PoC scenes, `.fl`) |
| The database of the simulation runs | `EXPERIMENTS/FL/DB/getting_started_poc.db` |
| The saved results | `EXPERIMENTS/FL/Results/` (for example `homr_sim_xgb`, `homr_rw_xgb`) |
| The saved models | `EXPERIMENTS/FL/Models/homr_sim_xgb.medflmodel` and `EXPERIMENTS/FL/Models/RealWorld/homr_rw_xgb/` |
| Holdout files, if you created some | `DATA/holdout/` |

Also delete the downloaded `MEDfl_GettingStarted_PoC.zip`, and the `dataset.csv` from Zenodo if you built the files yourself.

{% hint style="info" %}
If you made a workspace only for the PoC, simply delete the whole workspace folder (see [Part 3, step 3](#step-3-delete-the-workspace)).
{% endhint %}

---

## Part 2. Remove the client sites

Do this on **every computer that holds a site**: Machine A (`client-1`) and Machine B (`client-2`).

The **remove script** stops each site, removes its automatic start and its shortcut, and deletes its folder, with the copy of the data in it.

1. Download the remove script of your system: [Windows](LINK_MEDFL_REMOVE_WINDOWS) · [macOS](LINK_MEDFL_REMOVE_MACOS) · [Linux](LINK_MEDFL_REMOVE_LINUX).
2. Run it:
   * **Windows:** right-click `medfl_remove_site_windows.ps1`, then **Run with PowerShell**, and click **Yes** at the administrator prompt.
   * **macOS:** in Terminal, type `bash ` (with a space), drag the script into the window, and press **Enter**. Do not use `sudo`.
   * **Linux:** in a terminal opened in the script's folder, type `sudo bash medfl_remove_site_linux.sh`.
3. When it asks **Site to remove**, type `ALL`, then type `YES` to confirm.

The script deletes:

| | Windows | macOS and Linux |
| --- | --- | --- |
| First site (with its data, logs and its copy of MEDfl) | `C:\medfl\` | `~/medfl/` |
| Other sites | `C:\medfl_sites\` | `~/medfl_sites/` |
| Client app environment | | `~/medfl_app_env/` |
| Automatic start | Scheduled tasks **MEDfl agent \<site\>** | macOS: launch agents `org.medomics.medfl-agent.<site>` · Linux: services `medfl-agent-<site>` and menu entries **MEDfl \<site\>** |
| Shortcuts | Desktop shortcuts **MEDfl \<site\>** | |

4. Delete the folder where you downloaded the scripts, for example `Downloads/medfl_setup`. It contains the **setup script**, which holds the study's access key.

{% hint style="warning" %}
**Python and Tailscale are not removed by the script.** If you installed Python 3.12 only for MEDfl (macOS), you can uninstall it: delete the **Python 3.12** folder in **Applications**. For Tailscale, see [Part 4](#part-4-undo-the-coordinator-setup-and-remove-tailscale).
{% endhint %}

### Check that no site is left

Run the status script ([Windows](LINK_MEDFL_STATUS_WINDOWS) · [macOS](LINK_MEDFL_STATUS_MACOS) · [Linux](LINK_MEDFL_STATUS_LINUX)): it should find no site. On the coordinator, the sites no longer appear in the **FL Network** node.

---

## Part 3. Remove the MEDfl app

Do this on **Machine A**.

### Step 1. Uninstall the application

**Windows**

1. Open **Settings → Apps → Installed apps**.
2. Find **MEDfl**, click **⋯**, then **Uninstall**.

**macOS**

1. Quit the MEDfl app.
2. In **Applications**, drag **MEDfl** to the Trash, then empty the Trash.

**Linux**

```bash
sudo apt remove medfl-platform
```

### Step 2. Delete the app's components and settings

The uninstaller removes the application only. Its Python environment, MongoDB and settings stay on the computer: delete them yourself.

**Windows**

1. Open **File Explorer**, paste each path into the address bar, and delete the folder:

   | What | Folder |
   | --- | --- |
   | Python environment (with MEDfl) | `%USERPROFILE%\.medfl-app` |
   | Settings and recent workspaces | `%APPDATA%\MEDfl` |

2. Uninstall MongoDB: in **Settings → Apps → Installed apps**, find **MongoDB 7.0.12 (64 bit)**, click **⋯**, then **Uninstall**. Skip this if another program uses MongoDB.

**macOS**

In Terminal, type:

```bash
rm -rf ~/.medfl-app "$HOME/Library/Application Support/MEDfl"
```

This deletes the Python environment, MongoDB (both in `~/.medfl-app`) and the app's settings.

**Linux**

In a terminal, type:

```bash
rm -rf ~/.medfl-app ~/.config/MEDfl
sudo rm -rf /usr/local/lib/mongodb
sudo rm -f /usr/local/bin/mongod /usr/local/bin/mongos /usr/bin/mongod
```

The first line deletes the Python environment and the app's settings. The two other lines remove the MongoDB installed with the app: skip them if another program uses MongoDB.

{% hint style="info" %}
**Homebrew (macOS):** older versions of the app could install Homebrew to install MongoDB. Homebrew is a common tool used by many other programs: leave it unless you know you do not need it.
{% endhint %}

### Step 3. Delete the workspace

The workspace holds your data, scenes, results, models and the **MongoDB database** (in its hidden `.medomics` folder).

1. Make sure you copied what you want to keep.
2. Delete the workspace folder, for example `Documents/MEDfl_workspace`.

---

## Part 4. Undo the coordinator setup and remove Tailscale

### Step 1. Undo the coordinator settings (Machine A)

The coordinator script changed two settings of Machine A. Undo them:

| Setting | Windows (PowerShell as administrator) | macOS (Terminal) | Linux (terminal) |
| --- | --- | --- | --- |
| **Firewall rule** for the sites | `Remove-NetFirewallRule -DisplayName "MEDfl coordinator (Tailscale)"` | nothing to undo | `sudo ufw delete allow in on tailscale0 to any port 3000 proto tcp` then the same line with `8080` |
| **Sleep** turned off (only if you accepted it) | **Settings → System → Power** and choose a sleep delay again | `sudo pmset -c sleep 10 disksleep 10` | `sudo systemctl unmask sleep.target suspend.target hibernate.target hybrid-sleep.target` |

### Step 2. Remove the computers from the tailnet

1. Open the Tailscale admin console: <https://login.tailscale.com/admin/machines>.
2. For Machine A, Machine B and every site computer: click **⋯**, then **Remove**.
3. If you created an **OAuth client** or **auth keys** for the PoC, revoke them in **Settings → OAuth clients** and **Settings → Keys**.
4. If you created the Tailscale account only for the PoC, you can delete the tailnet in **Settings → General → Delete tailnet**.

### Step 3. Uninstall Tailscale (both machines)

Skip this step if you use Tailscale for something else.

| System | How |
| --- | --- |
| **Windows** | **Settings → Apps → Installed apps**, find **Tailscale**, click **⋯**, then **Uninstall**. |
| **macOS** | Quit Tailscale from the menu bar, then drag **Tailscale** from **Applications** to the Trash. |
| **Linux** | `sudo tailscale down` then `sudo apt remove tailscale` |

---

## Everything is removed

After the four parts:

* **Machine A** has no MEDfl app, no Python environment or MongoDB from the app, no site and no workspace.
* **Machine B** has no site and no copy of the PoC data.
* The **tailnet** has no MEDfl computer left.

To try MEDfl again later, start from the [installation guide](../installation.md).
