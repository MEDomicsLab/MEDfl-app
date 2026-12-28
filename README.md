<!-- TODO: uncomment when the header image is present.
<p align="center">
  <img src=".github/assets/readme/MEDfl_Header.png" width="100%" alt="MEDfl: Federated Learning for Medicine / The Application">
</p>
-->
<h1 align="center">MEDfl</h1>

<p align="center"><strong>A desktop application for federated learning in medical research.</strong></p>

<p align="center">
  <a href="https://github.com/MEDomicsLab/MEDfl-app/releases"><img src="https://img.shields.io/github/v/release/MEDomicsLab/MEDfl-app" alt="Release"></a>
  <a href="https://github.com/MEDomicsLab/MEDfl-app/actions/workflows/automaticBuilding.yml"><img src="https://img.shields.io/github/actions/workflow/status/MEDomicsLab/MEDfl-app/automaticBuilding.yml?label=build" alt="Build"></a>
  <a href="#supported-operating-systems"><img src="https://img.shields.io/badge/platforms-Windows%20%7C%20macOS%20%7C%20Linux-blue" alt="Platforms"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/MEDomicsLab/MEDfl-app" alt="License"></a>
</p>

<!-- TODO: uncomment when the animated demo is present.
<div>
  <picture>
    <source media="(min-width: 1150px)" srcset=".github/assets/readme/layout-spacer.svg" width="15%" height="204">
    <source media="(min-width: 850px)" srcset=".github/assets/readme/layout-spacer.svg" width="8%" height="204">
    <img src=".github/assets/readme/layout-spacer.svg" align="left" width="0" height="0" alt="">
  </picture>
  <picture>
    <source media="(min-width: 1150px)" srcset=".github/assets/readme/layout-spacer.svg" width="15%" height="204">
    <source media="(min-width: 850px)" srcset=".github/assets/readme/layout-spacer.svg" width="8%" height="204">
    <img src=".github/assets/readme/layout-spacer.svg" align="right" width="0" height="0" alt="">
  </picture>
  <a href=".github/assets/readme/medfl_gui.gif">
    <picture>
      <source media="(min-width: 1150px)" srcset=".github/assets/readme/medfl_gui.gif" width="41%">
      <source media="(min-width: 850px)" srcset=".github/assets/readme/medfl_gui.gif" width="43%">
      <img src=".github/assets/readme/medfl_gui.gif" align="right" width="48%" alt="Animated demo of the MEDfl app interface">
    </picture>
  </a>
  <br><br>
</div>
-->

<p>
  <picture><img src=".github/assets/readme/book-open.svg" width="20" height="20" alt="" align="absmiddle"></picture>&nbsp;&nbsp;&nbsp;<a href="https://medomicslab.gitbook.io/medfl-app-docs">Documentation</a>
</p>

<p>
  <picture><img src=".github/assets/readme/package.svg" width="20" height="20" alt="" align="absmiddle"></picture>&nbsp;&nbsp;&nbsp;<a href="https://github.com/MEDomicsLab/MEDfl">MEDfl&nbsp;Python&nbsp;package</a>
</p>

<p>
  <picture><img src=".github/assets/readme/app-window.svg" width="20" height="20" alt="" align="absmiddle"></picture>&nbsp;&nbsp;&nbsp;<a href="https://github.com/MEDomicsLab/MEDfl-app/releases">Download</a>
</p>

<!-- TODO: add links to the website and the paper when they are available, e.g.:
<p>
  <picture><img src=".github/assets/readme/joss.svg" width="20" height="20" alt="" align="absmiddle"></picture>&nbsp;&nbsp;&nbsp;<a href="">Paper</a>
</p>
-->

<br clear="all">

## <a id="table-of-contents"></a><img src=".github/assets/readme/list-tree.svg" width="28" height="28" alt="" align="absmiddle"> Table of Contents

- [Introduction](#introduction)
- [Installation](#installation)
- [Proofs of concept](#proofs-of-concept)
- [Documentation](#documentation)
- [Getting help](#getting-help)
- [Contributing](#contributing)
- [Citation](#citation)
- [License](#license)

## <a id="introduction"></a><img src=".github/assets/readme/compass.svg" width="28" height="28" alt="" align="absmiddle"> Introduction

The MEDfl app puts the [MEDfl Python package](https://github.com/MEDomicsLab/MEDfl) behind a graphical interface: federated learning experiments, from the first idea to a deployment across real hospitals, are designed and run from a single desktop app, without writing code.

Medical data is spread across many hospitals and research centres, and privacy laws, ethics rules and institutional policies usually keep it there. **Federated learning** brings the model to the data instead of the data to the model: each site trains the model on its own data, and only model updates and summary numbers leave the site. The patient data never moves.

Setting up a federated study is still hard: it takes programming, networking and machine learning skills that most clinical research teams do not have in one place. MEDfl structures the work in three stages, **conceptualization**, **simulation** on a single computer, then **real-world experimentation** across sites, and the app lets you:

<table>
  <tr>
    <td width="33%" valign="top">
      <img src=".github/assets/readme/workflow.svg" width="24" height="24" alt=""><br>
      <b>Design experiments</b><br>
      Build an experiment as a visual scene: dataset, network of sites, model and aggregation strategy.
    </td>
    <td width="33%" valign="top">
      <img src=".github/assets/readme/flask-conical.svg" width="24" height="24" alt=""><br>
      <b>Simulate</b><br>
      Test the idea on your own computer, each site being a CSV file, and compare models and strategies.
    </td>
    <td width="33%" valign="top">
      <img src=".github/assets/readme/network.svg" width="24" height="24" alt=""><br>
      <b>Deploy on real sites</b><br>
      Run the same experiment across real computers. Sites only run a small client script, and their data stays local.
    </td>
  </tr>
  <tr>
    <td width="33%" valign="top">
      <img src=".github/assets/readme/sliders-horizontal.svg" width="24" height="24" alt=""><br>
      <b>Tune and transfer</b><br>
      Optimize hyperparameters, and start federated training from a pretrained model (transfer learning).
    </td>
    <td width="33%" valign="top">
      <img src=".github/assets/readme/shield-check.svg" width="24" height="24" alt=""><br>
      <b>Protect privacy</b><br>
      Add differential privacy and measure what it costs in performance.
    </td>
    <td width="33%" valign="top">
      <img src=".github/assets/readme/chart-line.svg" width="24" height="24" alt=""><br>
      <b>Explain and evaluate</b><br>
      Federated SHAP, threshold optimization and holdout tests, then compare and save the final models.
    </td>
  </tr>
</table>

> [!TIP]
> In a real-world study, only the **coordinator** installs the app. The computers that hold a site's data run a small client script: see [Connecting client sites](https://medomicslab.gitbook.io/medfl-app-docs) in the documentation.

## <a id="installation"></a><img src=".github/assets/readme/package-open.svg" width="28" height="28" alt="" align="absmiddle"> Installation

### <a id="desktop-installer"></a> Desktop installer (recommended)

1. **[Download the MEDfl app](https://github.com/MEDomicsLab/MEDfl-app/releases)** for your operating system from GitHub Releases.
2. Follow the [Quick start guide](https://medomicslab.gitbook.io/medfl-app-docs/quick-start) to install the app and get started.

#### <a id="supported-operating-systems"></a> Supported operating systems

| Operating system               | Installer                      |
| ------------------------------ | ------------------------------ |
| Windows 10 or 11 (64-bit)      | `.exe`                         |
| Ubuntu 22.04 or later (64-bit) | `.deb`                         |
| macOS (Apple silicon)          | `.pkg` (recommended) or `.dmg` |

> [!NOTE]
> The installers are not signed yet. On **Windows**, if _Windows protected your PC_ appears, click **More info**, then **Run anyway**. On **macOS**, allow the installer in **System Settings → Privacy & Security → Open Anyway**, then after installing run `sudo xattr -cr /Applications/MEDfl.app` in the Terminal.

#### <a id="requirements"></a> Requirements

- A 64-bit operating system from the list above, and an administrator account.
- About 10 GB of free disk space for the app, its Python environment and its database, plus your data.
- An internet connection on first launch: the app downloads its own Python 3.9 environment (with MEDfl) into `~/.medfl-app/python`, and MongoDB. No Python installation is needed beforehand.

### <a id="run-from-source"></a> Run from source

<details>
<summary>Build and run locally, including development setup and installer builds</summary>

Prerequisites: [Git](https://git-scm.com/), [Node.js 18 or later](https://nodejs.org/) and [Go 1.22 or later](https://go.dev/doc/install) ([Go 1.24 or later on macOS](https://go.dev/doc/install)). Native npm packages also need the C++ build tools: the _Desktop development with C++_ workload of Visual Studio on Windows, `xcode-select --install` on macOS, `build-essential` on Linux.

```bash
git clone https://github.com/MEDomicsLab/MEDfl-app.git
cd MEDfl-app

# 1. JavaScript dependencies
npm install

# 2. Go server (rebuild it after any change to go_server/)
bash utilScripts/pack_GO_linux.sh      # Linux
bash utilScripts/pack_GO_mac.sh        # macOS
.\utilScripts\pack_GO.bat              # Windows

# 3. Start the app in development mode
npm run dev
```

**Python environment:** on first launch, the setup dialog installs Python 3.9 and the packages listed in [`pythonEnv/medfl_requirements.txt`](pythonEnv/medfl_requirements.txt) (MEDfl included), as well as MongoDB. No Conda is needed: do not use the `pythonEnv/create_conda_env_*` scripts, which install the requirements of the full MEDomics platform.

To build the installers yourself, run `npm run build:win`, `npm run build:linux` or `npm run build:mac` on the matching operating system. The files are written to `build/dist/`. The GitHub Actions workflows build them on tags: `w*` (Windows), `u*` (Linux), `m*` (macOS), or `v*` for all three in one release.

</details>

## <a id="proofs-of-concept"></a><img src=".github/assets/readme/flask-conical.svg" width="28" height="28" alt="" align="absmiddle"> Proofs of concept

New to the MEDfl app? Two guided studies are available in the [documentation](https://medomicslab.gitbook.io/medfl-app-docs):

- **Getting Started PoC: MEDfl in two clients.** A first tour of about an hour: the same small XGBoost experiment run twice, in **simulation** on your computer, then in the **real world** on two computers, with all the post-training options (federated SHAP, threshold optimization, holdout test, saved model).
- **Mortality Prediction PoC.** A complete study of in-hospital mortality prediction across **nine simulated hospitals**: transfer learning from a pretrained centralized model, a decision threshold chosen with Youden's J, a test on an independent holdout dataset, comparison with reference models, and optionally differential privacy and a real-world run.

## <a id="documentation"></a><img src=".github/assets/readme/book-open.svg" width="28" height="28" alt="" align="absmiddle"> Documentation

- [MEDfl app documentation](https://medomicslab.gitbook.io/medfl-app-docs), with the [Quick start](https://medomicslab.gitbook.io/medfl-app-docs/quick-start), the key concepts of federated learning, and step-by-step tutorials for simulation and real-world experiments
- [MEDfl Python package](https://github.com/MEDomicsLab/MEDfl), also on [PyPI](https://pypi.org/project/MEDfl/)
- The MEDfl app is the standalone version of the federated learning module of the [MEDomics platform](https://github.com/MEDomicsLab/MEDomics)

## <a id="getting-help"></a><img src=".github/assets/readme/life-buoy.svg" width="28" height="28" alt="" align="absmiddle"> Getting help

- **Bugs and feature requests**: open an issue on [GitHub Issues](https://github.com/MEDomicsLab/MEDfl-app/issues).
- **Questions and discussion**: join the [MEDomics Discord](https://discord.gg/ZbaGj8E6mP).

## <a id="contributing"></a><img src=".github/assets/readme/handshake.svg" width="28" height="28" alt="" align="absmiddle"> Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) and our [Code of Conduct](CODE_OF_CONDUCT.md).

## <a id="citation"></a><img src=".github/assets/readme/quote.svg" width="28" height="28" alt="" align="absmiddle"> Citation

If you use MEDfl in your research, please cite it using:

<!-- TODO: replace with the MEDfl reference (paper, DOI) when it is available -->

```bibtex
@misc{sahbi2026medfl,
  title  = {{MEDfl}: Federated Learning for Medicine},
  author = {Sahbi, Ouael and others},
  year   = {2026},
  url    = {https://github.com/MEDomicsLab/MEDfl}
}
```

## <a id="license"></a><img src=".github/assets/readme/scale.svg" width="28" height="28" alt="" align="absmiddle"> License

The MEDfl app is released under the [GNU General Public License v3.0](LICENSE).
