// Paths of the workspace use "\\" on Windows, and can mix both separators
export const parentFolder = (path) => path.replace(/[\\/][^\\/]*$/, "");
export const baseName = (path) => path.replace(/^.*[\\/]/, "");
export const fileStem = (path) => baseName(path).replace(/\.[^.]*$/, "");

// Weight of the positive samples in the loss of the neural network, 1 (no weighting) when the field of the Model node is empty
export const POSITIVE_CLASS_WEIGHT = "Positive class weight";
export const positiveClassWeight = (modelSettings) => {
  const value = modelSettings?.[POSITIVE_CLASS_WEIGHT];
  const isSet = typeof value === "number" ? !Number.isNaN(value) : typeof value === "string" && value.trim() !== "";
  return isSet ? Number(value) : 1;
};

export function toPythonLiteral(value) {
  if (value === null || value === undefined) return "None";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "None";
  if (typeof value === "boolean") return value ? "True" : "False";
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(toPythonLiteral).join(", ")}]`;
  if (typeof value === "object") {
    return `{${Object.entries(value)
      .map(([k, v]) => `${JSON.stringify(k)}: ${toPythonLiteral(v)}`)
      .join(", ")}}`;
  }
  return "None";
}

/**
 * Builds the "SHAP configuration" code cell shared by the NN and XGBoost server
 * notebooks, mirroring the SHAPConfig construction in runServer.py / run_xgb_rw_server.py.
 * The `explainer` is intentionally not read from `shapCfg` — the real backend scripts
 * hardcode it per model type ("gradient" for NN, "tree" for XGBoost), so `defaultExplainer`
 * is always used, matching that behavior exactly.
 *
 * @param {Object|null} shapCfg - The raw flShapNode settings object, or null/undefined if disabled.
 * @param {string} defaultExplainer - "gradient" (NN) or "tree" (XGBoost).
 * @param {number} cellNumber - Cell number for the comment header.
 */
function buildShapCell(shapCfg, defaultExplainer, cellNumber) {
  if (!shapCfg) {
    return (
      `# --- ${cellNumber}) SHAP configuration (disabled)\n` +
      `shap_config = None\n`
    );
  }
  return (
    `# --- ${cellNumber}) SHAP configuration\n` +
    `shap_config = SHAPConfig(\n` +
    `    enabled=True,\n` +
    `    explainer=${toPythonLiteral(defaultExplainer)},\n` +
    `    data_split=${toPythonLiteral(shapCfg.dataSplit ?? "validation")},\n` +
    `    background_size=${toPythonLiteral(shapCfg.backgroundSize ?? 100)},\n` +
    `    explanation_size=${toPythonLiteral(shapCfg.explanationSize ?? 50)},\n` +
    `    random_seed=${toPythonLiteral(shapCfg.random_seed ?? 42)},\n` +
    `    minimum_samples=${toPythonLiteral(shapCfg.minimumSamples ?? 10)},\n` +
    `    clipping_value=None,\n` +
    `    include_client_results=${toPythonLiteral(shapCfg.includeClientResults ?? true)},\n` +
    `)\n`
  );
}


/**
 * Builds the "Holdout test" code cell of the server notebooks: the HoldoutConfig built by rw_holdout.py.
 * @param {Object|null} holdout - HoldoutConfig() kwargs, or null when there is no holdout step.
 * @param {number} cellNumber - Cell number for the comment header.
 */
function buildHoldoutCell(holdout, cellNumber) {
  if (!holdout) return `# --- ${cellNumber}) Federated holdout test / threshold optimization (disabled)\nholdout_config = None\n`;
  const kwargs = Object.entries(holdout).map(([key, value]) => `    ${key}=${toPythonLiteral(value)},\n`).join("");
  return (
    `# --- ${cellNumber}) Federated holdout test / threshold optimization\n` +
    `from MEDfl.rw.holdout import HoldoutConfig\n\n` +
    `holdout_config = HoldoutConfig(\n    enabled=True,\n${kwargs})\n`
  );
}

/**
 * Builds the "Save the final model" code cell of the server notebooks, as rw_model_saving.py does:
 * one folder per model, a name already used gets the date and time added.
 * @param {Object|null} saving - {models_folder, name, add_timestamp}, or null when the model is not saved.
 * @param {number} cellNumber - Cell number for the comment header.
 */
function buildModelSavingCell(saving, cellNumber) {
  if (!saving) return `# --- ${cellNumber}) Save the final model (disabled)\nstrategy_kwargs["savingPath"] = None\n`;
  return (
    `# --- ${cellNumber}) Save the final model\n` +
    `import os\nimport re\nfrom datetime import datetime\n\n` +
    `models_folder = ${toPythonLiteral(saving.models_folder)}\n` +
    `timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")\n` +
    `model_name = ${toPythonLiteral(saving.name)}${saving.add_timestamp ? ` + "_" + timestamp` : ""}\n` +
    `model_name = re.sub(r"[^A-Za-z0-9_-]+", "_", model_name).strip("_") or "simulation"\n` +
    `if os.path.exists(os.path.join(models_folder, model_name)):\n` +
    `    model_name = f"{model_name}_{timestamp}"\n` +
    `saving_path = os.path.join(models_folder, model_name)\n` +
    `os.makedirs(saving_path, exist_ok=True)\n` +
    `strategy_kwargs["savingPath"] = saving_path\n` +
    `print("The final model will be saved in:", saving_path)\n`
  );
}

/**
 * Builds the last cell of the server notebooks when the model is saved: the metadata.json next to the model.
 * @param {string} modelType - "nn" or "xgboost".
 * @param {number} cellNumber - Cell number for the comment header.
 */
function buildModelMetadataCell(modelType, cellNumber) {
  const isXgb = modelType === "xgboost";
  return (
    `# --- ${cellNumber}) Describe the saved model (run after the server has stopped)\n` +
    `import json\n\n` +
    `model_files = sorted(f for f in os.listdir(saving_path) if "_final_model." in f)\n` +
    `if not model_files:\n` +
    `    raise RuntimeError("The server did not save a final model (did the last round complete?)")\n` +
    `selection = (server.federated_holdout_result or {}).get("threshold_selection") or {}\n` +
    `optimized = selection.get("status") == "completed"\n` +
    `metadata = {\n` +
    `    "format": "medfl-rw-model",\n` +
    `    "created": datetime.now().isoformat(timespec="seconds"),\n` +
    `    "name": model_name,\n` +
    `    "target": strategy_kwargs["target"],\n` +
    `    "task": ${isXgb ? `strategy_kwargs["task"]` : `"binary"`},\n` +
    `    "features": [f.strip() for f in strategy_kwargs["features"].split(",") if f.strip()],\n` +
    `    "preprocessing": ${isXgb ? `None` : `strategy_kwargs.get("preprocessing")`},\n` +
    `    "model": {\n` +
    `        "type": ${toPythonLiteral(modelType)},\n` +
    `        "file": model_files[-1],\n` +
    `        "threshold": selection["threshold"] if optimized else strategy_kwargs["threshold"],\n` +
    (isXgb ? `        "xgb_params": xgb_params,\n` : `        "architecture": strategy_kwargs.get("model_architecture") or "MEDfl default",\n`) +
    `    },\n` +
    `    "threshold_selection": selection if optimized else None,\n` +
    `    "training": {"rounds": num_rounds, "strategy": strategy_kwargs[${isXgb ? `"mode"` : `"name"`}]},\n` +
    `}\n` +
    `with open(os.path.join(saving_path, "metadata.json"), "w", encoding="utf-8") as file:\n` +
    `    json.dump(metadata, file, indent=2, default=str)\n`
  );
}

export const codeCell = (text) => ({ cell_type: "code", metadata: {}, execution_count: null, outputs: [], source: text.split("\n").map((s) => s + "\n") });

/**
 * Builds the notebook (as a JSON string) of a client site: the client the MEDfl agent starts for this model type.
 * The model, features and splits are sent by the server.
 *
 * @param {Object} cfg - The configuration object for the notebook.
 * @param {string} cfg.server_address - Address of the federated server, "host:port".
 * @param {string} cfg.data_path - The path to the local dataset.
 * @param {string} cfg.model_type - "nn" or "xgboost".
 * @param {string|null} [cfg.holdout_path] - The local holdout file, or null when the clients have none.
 * @returns {string} The notebook as a JSON string.
 */
export function buildNotebookText(cfg) {
  const isXGB = cfg.model_type === "xgboost";
  const className = isXGB ? "XGBoostFlowerClient" : "FlowerClient";
  const moduleName = isXGB ? "MEDfl.rw.xgboost.client" : "MEDfl.rw.client";

  const mdTitle =
    `# MEDfl Flower Client — ${isXGB ? "XGBoost" : "Neural Network"}\n` +
    `This notebook connects a client site to the federated server with **${className}** from \`${moduleName}\`.\n\n` +
    `**Notes:**\n` +
    `- Start the server notebook first, then run this one on every client site.\n` +
    `- Set \`data_path\` to the dataset of the site. The features, the target and the model settings come from the server.\n` +
    (isXGB ? "" : "- Provide a `DPConfig` if you want differential privacy; otherwise keep `dp_config = None`.\n");

  const cellImports = `# --- 1) Imports\nimport os\nfrom ${moduleName} import ${className}${isXGB ? "" : ", DPConfig"}\n`;

  const cellConfig =
    `# --- 2) Configuration\n` +
    `server_address = ${toPythonLiteral(cfg.server_address)}\n` +
    `data_path = ${toPythonLiteral(cfg.data_path)}\n` +
    `holdout_path = ${toPythonLiteral(cfg.holdout_path ?? null)}\n` +
    (isXGB ? "" : `dp_config = None\n`);

  const cellDataCheck =
    `# --- 3) Data check\n` +
    `if not os.path.exists(data_path):\n` +
    `    raise FileNotFoundError(f"Dataset not found: {data_path}")\n` +
    `if holdout_path and not os.path.exists(holdout_path):\n` +
    `    print(f"[WARN] No holdout file at {holdout_path}: this site will not take part in the holdout test")\n` +
    `    holdout_path = None\n`;

  const cellClientInit =
    `# --- 4) Create the client\nclient = ${className}(\n` +
    `    server_address=server_address,\n` +
    `    data_path=data_path,\n` +
    (isXGB ? "" : `    dp_config=dp_config,\n`) +
    `    holdout_path=holdout_path,\n` +
    `)\n`;

  const cellStart = `# --- 5) Start the client\nclient.start()\n`;

  const nb = {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      kernelspec: { name: "python3", display_name: "Python 3", language: "python" },
      language_info: { name: "python", version: "3.x" },
    },
    cells: [
      { cell_type: "markdown", metadata: {}, source: mdTitle.split("\n").map((s) => s + "\n") },
      ...[cellImports, cellConfig, cellDataCheck, cellClientInit, cellStart].map(codeCell),
    ],
  };

  return JSON.stringify(nb, null, 2);
}


// serverNotebookBuilder.js

/**
 * Build a Jupyter .ipynb (JSON text) that configures and starts a MEDfl FederatedServer.
 *
 * @param {Object} cfg
 * @param {string} cfg.host
 * @param {number} cfg.port
 * @param {number} cfg.num_rounds         // server num_rounds
 * @param {Object} cfg.strategy           // Strategy() kwargs
 * @param {string} cfg.strategy.name
 * @param {number} cfg.strategy.fraction_fit
 * @param {number} cfg.strategy.min_fit_clients
 * @param {number} cfg.strategy.min_evaluate_clients
 * @param {number} cfg.strategy.min_available_clients
 * @param {number} cfg.strategy.local_epochs
 * @param {number} cfg.strategy.threshold
 * @param {number} cfg.strategy.learning_rate
 * @param {string} cfg.strategy.optimizer_name
 * @param {number} [cfg.strategy.pos_weight] - Weight of the positive samples in the clients' loss.
 * @param {number} cfg.strategy.saveOnRounds
 * @param {number} cfg.strategy.total_rounds
 * @param {string} [cfg.strategy.features] - Comma-separated feature columns.
 * @param {string} [cfg.strategy.target] - Target column name.
 * @param {number} [cfg.strategy.val_fraction]
 * @param {number} [cfg.strategy.test_fraction]
 * @param {string} [cfg.strategy.split_mode] - "global" or "per_client".
 * @param {string} [cfg.strategy.id_col]
 * @param {Object} [cfg.strategy.client_fractions]
 * @param {boolean} [cfg.use_transfer_learning] - Whether to load pretrained weights.
 * @param {string} [cfg.pretrained_model_path] - Path to the pretrained model (required if use_transfer_learning).
 * @param {Object|null} [cfg.shap] - The raw flShapNode settings, or null/undefined if SHAP is disabled.
 * @param {Object|null} [cfg.holdout] - HoldoutConfig() kwargs, or null/undefined when there is no holdout step.
 * @param {Object|null} [cfg.model_saving] - {models_folder, name, add_timestamp}, or null/undefined when the model is not saved.
 */
export function buildServerNotebookText(cfg) {
  // Safe defaults (you can override via cfg)
  const host = cfg.host ?? "0.0.0.0";
  const port = cfg.port ?? 8080;
  const num_rounds = cfg.num_rounds ?? 10;

  const strategy = {
    name: "FedAvg",
    fraction_fit: 1,
    min_fit_clients: 1,
    min_evaluate_clients: 1,
    min_available_clients: 1,
    local_epochs: 1,
    threshold: 0.5,
    learning_rate: 0.01,
    optimizer_name: "SGD",
    pos_weight: 1,
    saveOnRounds: 3,
    total_rounds: 10,
    features: "",
    target: "",
    val_fraction: 0.10,
    test_fraction: 0.10,
    split_mode: "global",
    id_col: "id",
    client_fractions: {},
    ...(cfg.strategy || {}),
  };

  const useTransferLearning = !!cfg.use_transfer_learning;
  const pretrainedModelPath = cfg.pretrained_model_path ?? "";
  const shap = cfg.shap ?? null;

  const mdTitle =
    `# MEDfl Federated Server — Strategy & Launch\n` +
    `This notebook builds a **Strategy** and starts a **FederatedServer** from \`MEDfl.rw.server\`.\n\n` +
    `Edit the parameters below as needed before running.\n`;

  const cellImports =
    `# --- 1) Imports\n` +
    `from MEDfl.rw.server import FederatedServer, Strategy\n` +
    `from MEDfl.LearningManager.shap import SHAPConfig\n`;

  const cellConfig =
    `# --- 2) Server & Strategy configuration\n` +
    `host = ${toPythonLiteral(host)}\n` +
    `port = ${toPythonLiteral(port)}\n` +
    `num_rounds = ${toPythonLiteral(num_rounds)}\n\n` +
    `strategy_kwargs = {\n` +
    `    "name": ${toPythonLiteral(strategy.name)},\n` +
    `    "fraction_fit": ${toPythonLiteral(strategy.fraction_fit)},\n` +
    `    "min_fit_clients": ${toPythonLiteral(strategy.min_fit_clients)},\n` +
    `    "min_evaluate_clients": ${toPythonLiteral(strategy.min_evaluate_clients)},\n` +
    `    "min_available_clients": ${toPythonLiteral(strategy.min_available_clients)},\n` +
    `    "local_epochs": ${toPythonLiteral(strategy.local_epochs)},\n` +
    `    "threshold": ${toPythonLiteral(strategy.threshold)},\n` +
    `    "learning_rate": ${toPythonLiteral(strategy.learning_rate)},\n` +
    `    "optimizer_name": ${toPythonLiteral(strategy.optimizer_name)},\n` +
    `    "pos_weight": ${toPythonLiteral(strategy.pos_weight)},\n` +
    `    "saveOnRounds": ${toPythonLiteral(strategy.saveOnRounds)},\n` +
    `    "total_rounds": ${toPythonLiteral(strategy.total_rounds)},\n` +
    `    "features": ${toPythonLiteral(strategy.features)},\n` +
    `    "target": ${toPythonLiteral(strategy.target)},\n` +
    `    "val_fraction": ${toPythonLiteral(strategy.val_fraction)},\n` +
    `    "test_fraction": ${toPythonLiteral(strategy.test_fraction)},\n` +
    `    "split_mode": ${toPythonLiteral(strategy.split_mode)},\n` +
    `    "id_col": ${toPythonLiteral(strategy.id_col)},\n` +
    `    "client_fractions": ${toPythonLiteral(strategy.client_fractions)},\n` +
    `}\n`;

  // same conversion as rw_transfer.py: the notebook must also run outside the app
  const cellTransfer = !useTransferLearning
    ? `# --- 3) Transfer learning (disabled): the training starts from random weights\n`
    : `# --- 3) Transfer learning: start from a simulation model (.medflmodel)\n` +
      `import io\nimport json\nimport re\nimport zipfile\n\nimport torch\nfrom MEDfl.rw.model import Net\n\n` +
      `pretrained_model_path = ${toPythonLiteral(pretrainedModelPath)}\n\n` +
      `with zipfile.ZipFile(pretrained_model_path) as package:\n` +
      `    model_metadata = json.loads(package.read("metadata.json"))\n` +
      `    model_info = model_metadata.get("model") or {}\n` +
      `    if model_info.get("type") != "nn" or model_metadata.get("task", "binary") != "binary":\n` +
      `        raise ValueError("Transfer learning needs a binary neural network saved by the simulation")\n` +
      `    state_dict = torch.load(io.BytesIO(package.read(model_info.get("file") or "model.pth")), map_location="cpu", weights_only=True)\n\n` +
      `# the clients apply the preprocessing of the simulation, with the features of the model in its order\n` +
      `scaler = model_metadata["preprocessing"]["scaler"]\n` +
      `fill_values = (model_metadata["preprocessing"].get("missing_values") or {}).get("fallback_values") or scaler["mean"]\n` +
      `preprocessing = {\n` +
      `    "features": list(model_metadata["features"]),\n` +
      `    "fill_values": [float(v) for v in fill_values],\n` +
      `    "mean": [float(v) for v in scaler["mean"]],\n` +
      `    "scale": [float(v) for v in scaler["scale"]],\n` +
      `}\n\n` +
      `# simulation network (layers.<i>) -> real-world Net (blocks.<i>.lin, then out for the last layer)\n` +
      `last = max(int(re.match(r"layers\\.(\\d+)\\.", key).group(1)) for key in state_dict)\n` +
      `converted = {}\n` +
      `for key, tensor in state_dict.items():\n` +
      `    _, index, kind = key.split(".")\n` +
      `    converted[f"out.{kind}" if int(index) == last else f"blocks.{index}.lin.{kind}"] = tensor\n` +
      `model_architecture = {\n` +
      `    "hidden_dims": [int(state_dict[f"layers.{i}.weight"].shape[0]) for i in range(last)],\n` +
      `    "batchnorm": False,\n` +
      `    "activation": "relu",\n` +
      `    "dropout": 0.0,\n` +
      `}\n` +
      `model = Net(len(preprocessing["features"]), **model_architecture)\n` +
      `model.load_state_dict(converted, strict=True)\n\n` +
      `strategy_kwargs.update(\n` +
      `    features=",".join(preprocessing["features"]),\n` +
      `    initial_parameters=[value.detach().cpu().numpy() for value in model.state_dict().values()],\n` +
      `    model_architecture=model_architecture,\n` +
      `    preprocessing=preprocessing,\n` +
      `)\n`;

  const cellShap = buildShapCell(shap, "gradient", 4);
  const cellHoldout = buildHoldoutCell(cfg.holdout ?? null, 5);
  const cellSaving = buildModelSavingCell(cfg.model_saving ?? null, 6);

  const cellStrategy =
    `# --- 7) Create Strategy\n` +
    `custom_strategy = Strategy(**strategy_kwargs)\n` +
    `print("Strategy created:", custom_strategy)\n`;

  const cellServer =
    `# --- 8) Create FederatedServer\n` +
    `server = FederatedServer(\n` +
    `    host=host,\n` +
    `    port=port,\n` +
    `    num_rounds=num_rounds,\n` +
    `    strategy=custom_strategy,\n` +
    `    shap_config=shap_config,\n` +
    `    holdout_config=holdout_config,\n` +
    `)\n` +
    `print(f"Server ready at {host}:{port} for {num_rounds} rounds.")\n`;

  const cellStart =
    `# --- 9) Start server (blocking)\n` +
    `server.start()\n`;

  const nb = {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      kernelspec: { name: "python3", display_name: "Python 3", language: "python" },
      language_info: { name: "python", version: "3.x" },
    },
    cells: [
      { cell_type: "markdown", metadata: {}, source: mdTitle.split("\n").map((s) => s + "\n") },
      ...[cellImports, cellConfig, cellTransfer, cellShap, cellHoldout, cellSaving, cellStrategy, cellServer, cellStart].map(codeCell),
      ...(cfg.model_saving ? [codeCell(buildModelMetadataCell("nn", 10))] : []),
    ],
  };

  return JSON.stringify(nb, null, 2);
}


// serverXgbNotebookBuilder.js

/**
 * Build a Jupyter .ipynb (JSON text) that configures and starts a MEDfl FederatedServer
 * using the federated XGBoost strategy.
 *
 * @param {Object} cfg
 * @param {string} cfg.host
 * @param {number} cfg.port
 * @param {number} cfg.num_rounds
 * @param {Object} cfg.strategy           // XGBoostStrategy() kwargs
 * @param {string} cfg.strategy.mode
 * @param {string} cfg.strategy.task
 * @param {number} [cfg.strategy.num_classes]
 * @param {string} cfg.strategy.features
 * @param {string} cfg.strategy.target
 * @param {number} cfg.strategy.local_num_boost_round
 * @param {string} cfg.strategy.xgb_objective
 * @param {string} cfg.strategy.xgb_eval_metric
 * @param {string} cfg.strategy.xgb_tree_method
 * @param {number} cfg.strategy.xgb_max_depth
 * @param {number} cfg.strategy.xgb_eta
 * @param {number} cfg.strategy.xgb_subsample
 * @param {number} cfg.strategy.xgb_colsample_bytree
 * @param {number} cfg.strategy.fraction_fit
 * @param {number} cfg.strategy.fraction_evaluate
 * @param {number} cfg.strategy.min_fit_clients
 * @param {number} cfg.strategy.min_evaluate_clients
 * @param {number} cfg.strategy.min_available_clients
 * @param {number} cfg.strategy.threshold
 * @param {number} cfg.strategy.saveOnRounds
 * @param {number} cfg.strategy.total_rounds
 * @param {number} cfg.strategy.val_fraction
 * @param {number} cfg.strategy.test_fraction
 * @param {string} cfg.strategy.split_mode
 * @param {string} cfg.strategy.id_col
 * @param {Object} cfg.strategy.client_fractions
 * @param {Object|null} [cfg.shap] - The raw flShapNode settings, or null/undefined if SHAP is disabled.
 * @param {Object|null} [cfg.holdout] - HoldoutConfig() kwargs, or null/undefined when there is no holdout step.
 * @param {Object|null} [cfg.model_saving] - {models_folder, name, add_timestamp}, or null/undefined when the model is not saved.
 */
export function buildXgbServerNotebookText(cfg) {
  const host = cfg.host ?? "0.0.0.0";
  const port = cfg.port ?? 8080;
  const num_rounds = cfg.num_rounds ?? 10;
  const shap = cfg.shap ?? null;

  const strategy = {
    mode: "bagging",
    task: "binary",
    num_classes: null,
    features: "",
    target: "",
    local_num_boost_round: 10,
    xgb_objective: "binary:logistic",
    xgb_eval_metric: "auc",
    xgb_tree_method: "hist",
    xgb_max_depth: 6,
    xgb_eta: 0.1,
    xgb_subsample: 1.0,
    xgb_colsample_bytree: 1.0,
    fraction_fit: 1,
    fraction_evaluate: 1,
    min_fit_clients: 1,
    min_evaluate_clients: 1,
    min_available_clients: 1,
    threshold: 0.5,
    saveOnRounds: 1,
    total_rounds: 10,
    val_fraction: 0.10,
    test_fraction: 0.10,
    split_mode: "global",
    id_col: "id",
    client_fractions: {},
    ...(cfg.strategy || {}),
  };

  const mdTitle =
    `# MEDfl Federated XGBoost Server — Strategy & Launch\n` +
    `This notebook builds an **XGBoostStrategy** and starts a **FederatedServer** from \`MEDfl.rw.server\` / \`MEDfl.rw.xgboost.strategy\`.\n\n` +
    `Edit the parameters below as needed before running.\n`;

  const cellImportsXgb =
    `# --- 1) Imports\n` +
    `from MEDfl.rw.server import FederatedServer\n` +
    `from MEDfl.rw.xgboost.strategy import XGBoostStrategy\n` +
    `from MEDfl.LearningManager.shap import SHAPConfig\n`;

  const cellConfigXgb =
    `# --- 2) Server & Strategy configuration\n` +
    `host = ${toPythonLiteral(host)}\n` +
    `port = ${toPythonLiteral(port)}\n` +
    `num_rounds = ${toPythonLiteral(num_rounds)}\n\n` +
    `xgb_params = {\n` +
    `    "objective": ${toPythonLiteral(strategy.xgb_objective)},\n` +
    `    "eval_metric": ${toPythonLiteral(strategy.xgb_eval_metric)},\n` +
    `    "tree_method": ${toPythonLiteral(strategy.xgb_tree_method)},\n` +
    `    "max_depth": ${toPythonLiteral(strategy.xgb_max_depth)},\n` +
    `    "eta": ${toPythonLiteral(strategy.xgb_eta)},\n` +
    `    "subsample": ${toPythonLiteral(strategy.xgb_subsample)},\n` +
    `    "colsample_bytree": ${toPythonLiteral(strategy.xgb_colsample_bytree)},\n` +
    `}\n\n` +
    `strategy_kwargs = {\n` +
    `    "mode": ${toPythonLiteral(strategy.mode)},\n` +
    `    "task": ${toPythonLiteral(strategy.task)},\n` +
    `    "num_classes": ${toPythonLiteral(strategy.num_classes)},\n` +
    `    "features": ${toPythonLiteral(strategy.features)},\n` +
    `    "target": ${toPythonLiteral(strategy.target)},\n` +
    `    "local_num_boost_round": ${toPythonLiteral(strategy.local_num_boost_round)},\n` +
    `    "xgb_params": xgb_params,\n` +
    `    "fraction_fit": ${toPythonLiteral(strategy.fraction_fit)},\n` +
    `    "fraction_evaluate": ${toPythonLiteral(strategy.fraction_evaluate)},\n` +
    `    "min_fit_clients": ${toPythonLiteral(strategy.min_fit_clients)},\n` +
    `    "min_evaluate_clients": ${toPythonLiteral(strategy.min_evaluate_clients)},\n` +
    `    "min_available_clients": ${toPythonLiteral(strategy.min_available_clients)},\n` +
    `    "threshold": ${toPythonLiteral(strategy.threshold)},\n` +
    `    "saveOnRounds": ${toPythonLiteral(strategy.saveOnRounds)},\n` +
    `    "total_rounds": ${toPythonLiteral(strategy.total_rounds)},\n` +
    `    "val_fraction": ${toPythonLiteral(strategy.val_fraction)},\n` +
    `    "test_fraction": ${toPythonLiteral(strategy.test_fraction)},\n` +
    `    "split_mode": ${toPythonLiteral(strategy.split_mode)},\n` +
    `    "id_col": ${toPythonLiteral(strategy.id_col)},\n` +
    `    "client_fractions": ${toPythonLiteral(strategy.client_fractions)},\n` +
    `}\n`;

  const cellShapXgb = buildShapCell(shap, "tree", 3);
  const cellHoldoutXgb = buildHoldoutCell(cfg.holdout ?? null, 4);
  const cellSavingXgb = buildModelSavingCell(cfg.model_saving ?? null, 5);

  const cellStrategyXgb =
    `# --- 6) Create XGBoostStrategy\n` +
    `custom_strategy = XGBoostStrategy(**strategy_kwargs)\n` +
    `print("XGBoost strategy created:", custom_strategy)\n`;

  const cellServerXgb =
    `# --- 7) Create FederatedServer\n` +
    `server = FederatedServer(\n` +
    `    host=host,\n` +
    `    port=port,\n` +
    `    num_rounds=num_rounds,\n` +
    `    strategy=custom_strategy,\n` +
    `    shap_config=shap_config,\n` +
    `    holdout_config=holdout_config,\n` +
    `)\n` +
    `print(f"Server ready at {host}:{port} for {num_rounds} rounds.")\n`;

  const cellStartXgb =
    `# --- 8) Start server (blocking)\n` +
    `server.start()\n`;

  const nbXgb = {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      kernelspec: { name: "python3", display_name: "Python 3", language: "python" },
      language_info: { name: "python", version: "3.x" },
    },
    cells: [
      { cell_type: "markdown", metadata: {}, source: mdTitle.split("\n").map((s) => s + "\n") },
      ...[cellImportsXgb, cellConfigXgb, cellShapXgb, cellHoldoutXgb, cellSavingXgb, cellStrategyXgb, cellServerXgb, cellStartXgb].map(codeCell),
      ...(cfg.model_saving ? [codeCell(buildModelMetadataCell("xgboost", 9))] : []),
    ],
  };

  return JSON.stringify(nbXgb, null, 2);
}
