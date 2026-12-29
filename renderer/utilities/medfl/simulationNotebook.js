import { baseName, codeCell, POSITIVE_CLASS_WEIGHT, positiveClassWeight, toPythonLiteral as py } from "./flUtils"
import { buildOptimisationConfig } from "./optimisationConfig"

/**
 * Generates the Jupyter notebook of one configuration of a simulation scene.
 * It runs the same steps as pythonCode/modules/medfl/run_fl_pipeline_copy.py (training) and flParamsOptim.py
 * (hyperparameter optimization): keep them synchronized.
 */

// Files of pythonCode/modules/medfl the post-training options use, copied in this folder next to the notebook
export const HELPERS_FOLDER = "medfl_helpers"
export const HELPER_FILES = ["model_package.py", "holdout_eval.py", "threshold_selection.py", "rw_holdout.py"]

// an input never filled can hold {}
const isEmpty = (value) => value === undefined || value === null || value === "" || (typeof value === "object" && Object.keys(value).length === 0)
const asBool = (value, defaultValue) => (isEmpty(value) ? defaultValue : !["false", "0", "no"].includes(String(value).trim().toLowerCase()))

const number = (value, name, defaultValue) => {
  const result = isEmpty(value) ? defaultValue : Number(value)
  if (result === undefined || !Number.isFinite(result)) throw new Error(`"${name}" must be set to a valid number`)
  return result
}

const positive = (value, name, defaultValue) => {
  const result = number(value, name, defaultValue)
  if (result <= 0) throw new Error(`"${name}" must be greater than 0`)
  return result
}

const required = (value, message) => {
  if (isEmpty(value)) throw new Error(message)
  return value
}

const buildNotebook = (title, cells) =>
  JSON.stringify(
    {
      nbformat: 4,
      nbformat_minor: 4,
      metadata: {
        kernelspec: { name: "python3", display_name: "Python 3", language: "python" },
        language_info: { name: "python" }
      },
      cells: [{ cell_type: "markdown", metadata: {}, source: [title] }, ...cells.filter(Boolean).map((cell, index) => codeCell(`# --- ${index + 1}) ${cell.trim()}`))]
    },
    null,
    2
  )

// ---------------------------------------------------------------- cells shared by the two model types

const configCell = (config, options) => {
  const dataset = config.masterDatasetNode
  const network = config.Network
  const clients = network.clients.map((client) => ({
    name: client.name,
    type: client.type,
    dataset: required(client.dataset?.path, `Select a dataset in the client "${client.name}"`),
    ...(options.federatedHoldout ? { holdout: client.holdout?.path || null } : {})
  }))
  if (!clients.some((client) => client.type === "Train node")) throw new Error("The network has no training client")

  return `Configuration
master_dataset = ${py(required(dataset.path, "Select a file in the Dataset node"))}
target = ${py(required(dataset.target, "Select a target in the Dataset node"))}
validation_fraction = ${py(number(dataset.validationFraction, "Validation fraction", 0.2))}
test_fraction = ${py(number(dataset.testFraction, "Test fraction", 0.15))}

network_name = ${py(network.name || "Network")}
clients = [
${clients.map((client) => `    ${py(client)},`).join("\n")}
]
num_rounds = ${py(positive(network.server.nRounds, "Number of rounds"))}

# database of this notebook: the one of the app is not modified
database_file = os.path.abspath(${py(options.databaseFile)})`
}

const DATASET_CELL = `Create the network, the clients and the federated dataset
set_db_config(database_file)
DatabaseManager().create_MEDfl_db(path_to_csv=master_dataset)

# the names must be unique in the database
run_id = datetime.now().strftime("%Y%m%d_%H%M%S_%f")

network = Network(f"{network_name}_{run_id}")
network.create_network()
network.create_master_dataset(master_dataset)

fl_setup = FLsetup(name=f"setup_{run_id}", description="experiment", network=network)
fl_setup.create()

train_clients = []
for client in clients:
    is_train_node = client["type"] == "Train node"
    node = Node(name=f"{client['name']}_{run_id}", train=1 if is_train_node else 0)
    network.add_node(node)
    node.upload_dataset("datasetName", client["dataset"])
    if is_train_node:
        train_clients.append(node)

# same train / validation split at every run, without fixing the randomness of the training
rng_state = torch.get_rng_state()
torch.manual_seed(42)
try:
    fl_dataset = fl_setup.create_federated_dataset(
        output=target,
        fit_encode=[],
        to_drop=[target],
        val_frac=validation_fraction,
        test_frac=test_fraction,
    )
finally:
    torch.set_rng_state(rng_state)

feature_names = [column for column in pd.read_csv(master_dataset, nrows=1).columns if column != target]
print(f"{len(fl_dataset.trainloaders)} training clients, {fl_dataset.size} features")`

const shapCode = (shap, explainer, extra = "") =>
  shap
    ? `shap_config = SHAPConfig(
    enabled=True,
    explainer=${py(explainer)},
    data_split=${py(shap.dataSplit ?? "validation")},
    background_size=${py(number(shap.backgroundSize, "SHAP background size", 100))},
    explanation_size=${py(number(shap.explanationSize, "SHAP explanation size", 50))},
    random_seed=${py(number(shap.random_seed, "SHAP random seed", 42))},
    feature_names=feature_names,
    minimum_samples=${py(number(shap.minimumSamples, "SHAP minimum samples", 10))},
    clipping_value=None,
    include_client_results=${py(asBool(shap.includeClientResults, true))},
${extra})`
    : `shap_config = None`

/**
 * Threshold optimization, holdout test and saving of the final model, as _finalize_model of the run script
 */
const postTrainingCell = (config, options, { task, saveCall, modelSettings }) => {
  const { holdout, threshold, saving, federatedHoldout } = options
  if (!options.usesFinalModel) return null
  const customName = String(saving.modelName || "").trim()
  const keepModel = asBool(saving.saveModel, true)
  let name = `f"${"{scene_name}"}_config${options.index + 1}_{timestamp}"`
  if (customName) name = py(options.configCount > 1 ? `${customName}_config${options.index + 1}` : customName)

  let code = `Post-training options
sys.path.insert(0, os.path.abspath(${py(HELPERS_FOLDER)}))
from model_package import MODEL_PACKAGE_EXTENSION, build_preprocessing, ${saveCall.name}, safe_file_name, set_package_threshold

scene_name = ${py(options.sceneName)}
timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
model_name = ${name}
`
  code += keepModel
    ? `models_folder = ${py(options.modelsFolder)}
# never overwrite a saved model
if os.path.exists(os.path.join(models_folder, safe_file_name(model_name) + MODEL_PACKAGE_EXTENSION)):
    model_name = f"{model_name}_{timestamp}"
`
    : `# "Save the final model" is off: the model is only written for the steps below
models_folder = tempfile.mkdtemp(prefix="medfl_holdout_")
`
  code += `
metadata = {
    "name": model_name,
    "target": target,
    "task": ${py(task)},
    **build_preprocessing(fl_setup, train_clients, target),
    "training": {
        "scene": scene_name,
        "configuration": ${options.index + 1},
        "master_dataset": master_dataset,
        "clients": [{key: client[key] for key in ("name", "type", "dataset")} for client in clients],
        "rounds": num_rounds,
        "aggregation": ${py(config.flStrategyNode["Aggregation algorithm"])},
        "model_settings": ${py(modelSettings)},
    },
}
model_path = ${saveCall.name}(models_folder, model_name, ${saveCall.args}, metadata)
print("Final model:", model_path)
`
  if (threshold) {
    code += `
# decision threshold chosen on the learning set of the training clients, and stored in the model
from threshold_selection import optimize_model_threshold

threshold_selection = optimize_model_threshold(
    model_path, fl_dataset, ${py(isEmpty(threshold.thresholdCriterion) ? "youden" : threshold.thresholdCriterion)}, ${py(number(threshold.targetSensitivity, "Target sensitivity", 0.9))}
)
set_package_threshold(model_path, threshold_selection)
print("Optimized threshold:", threshold_selection["threshold"])
`
  }
  if (holdout) {
    code += `
holdout_threshold = ${threshold ? `threshold_selection["threshold"]` : py(number(holdout.threshold, "Holdout threshold", 0.5))}
`
    code += federatedHoldout
      ? `# each client tests the final model on its own holdout file, then the results are aggregated
from holdout_eval import evaluate_federated_holdout
from rw_holdout import build_holdout_config

holdout_config = build_holdout_config({"flHoldoutNode": {
    "threshold": holdout_threshold,
    "minimumSamples": ${py(number(holdout.minimumSamples, "Holdout minimum samples", 10))},
    "numBins": ${py(number(holdout.numBins, "Holdout number of bins", 100))},
    "includeClientResults": ${py(asBool(holdout.includeClientResults, true))},
}})
holdout_results = evaluate_federated_holdout(model_path, [(client["name"], client["holdout"]) for client in clients], holdout_config)
print("Federated holdout test:", holdout_results.get("status"), (holdout_results.get("pooled") or {}).get("metrics"))
`
      : `from holdout_eval import evaluate_model_package

holdout_results = evaluate_model_package(model_path, ${py(required(holdout.file?.path, "Select a holdout dataset in the Post-training options"))}, holdout_threshold)
print("Holdout test:", holdout_results["metrics"])
`
  }
  if (!keepModel) code += `\nshutil.rmtree(models_folder, ignore_errors=True)\n`
  return code
}

const importsCell = (imports) => `Imports
import getpass
import os
import shutil
import sys
import tempfile
from datetime import datetime

# Ray simulates the clients: one temporary folder per user of the computer
os.environ.setdefault("RAY_TMPDIR", os.path.join(tempfile.gettempdir(), f"ray_{getpass.getuser()}"))

import pandas as pd
import torch
from MEDfl.LearningManager.utils import set_db_config
from MEDfl.NetManager.database_connector import DatabaseManager
from MEDfl.NetManager.flsetup import FLsetup
from MEDfl.NetManager.network import Network
from MEDfl.NetManager.node import Node
from MEDfl.LearningManager.shap import SHAPConfig
${imports}`

// ---------------------------------------------------------------- neural network

const neuralNetworkCells = (config, options) => {
  const model = config.flModelNode
  const strategy = config.flStrategyNode
  const server = config.Network.server
  const optimizer = { adam: "Adam", sgd: "SGD", rmsprop: "RMSprop" }[String(model.optimizer || "").toLowerCase()]
  if (!optimizer) throw new Error("Choose an optimizer in the Model node: Adam, SGD or RMSprop")
  const classWeight = positive(positiveClassWeight(model), POSITIVE_CLASS_WEIGHT)
  const transferLearning = model.activateTl === "true"
  const privacy = server.activateDP === "Activate"

  return [
    importsCell(`import torch.nn as nn
import torch.nn.functional as F
from MEDfl.LearningManager.flpipeline import FLpipeline
from MEDfl.LearningManager.model import Model
from MEDfl.LearningManager.server import FlowerServer
from MEDfl.LearningManager.strategy import Strategy${privacy ? "\nfrom MEDfl.LearningManager.dp import DPConfig" : ""}`),
    configCell(config, options),
    DATASET_CELL,
    `Create the model
num_layers = ${py(positive(model["Number of layers"], "Number of layers"))}
hidden_size = ${py(positive(model["Hidden size"], "Hidden size"))}


class BinaryClassifier(nn.Module):
    def __init__(self, input_size, num_layers, layer_size):
        super().__init__()
        layers = [nn.Linear(input_size, layer_size)]
        layers += [nn.Linear(layer_size, layer_size) for _ in range(num_layers - 1)]
        layers.append(nn.Linear(layer_size, 1))
        self.layers = nn.ModuleList(layers)

    def forward(self, x):
        for layer in self.layers[:-1]:
            x = F.relu(layer(x))
        return self.layers[-1](x)


model = BinaryClassifier(fl_dataset.size, num_layers, hidden_size)
${
  transferLearning
    ? `
# transfer learning: the pretrained state_dict must have the same features and architecture
pretrained_model = ${py(required(model.file?.path, "Transfer learning is on but no pretrained model is selected"))}
model.load_state_dict(torch.load(pretrained_model, map_location="cpu", weights_only=True), strict=True)
`
    : ""
}
optimizer = torch.optim.${optimizer}(model.parameters(), lr=${py(positive(model["learning rate"], "learning rate"))})
criterion = nn.BCEWithLogitsLoss(pos_weight=torch.tensor([${py(classWeight)}]))
global_model = Model(model, optimizer, criterion)`,
    `Create the strategy
strategy = Strategy(
    ${py(required(strategy["Aggregation algorithm"], "Choose an aggregation algorithm in the FL Strategy node"))},
    fraction_fit=${py(number(strategy["Training fraction"], "Training fraction"))},
    fraction_evaluate=${py(number(strategy["Evaluation fraction"], "Evaluation fraction"))},
    min_fit_clients=${py(number(strategy["Minimal used clients for training"], "Minimal used clients for training"))},
    min_evaluate_clients=${py(number(strategy["Minimal used clients for evaluation"], "Minimal used clients for evaluation"))},
    min_available_clients=${py(number(strategy["Minimal available clients"], "Minimal available clients"))},
    initial_parameters=global_model.get_parameters(),
)
strategy.create_strategy()`,
    `Create the server
${shapCode(config.flShapNode, config.flShapNode?.explainer ?? "gradient")}

server = FlowerServer(
    global_model,
    strategy=strategy,
    num_rounds=num_rounds,
    num_clients=len(fl_dataset.trainloaders),
    fed_dataset=fl_dataset,
    diff_privacy=${py(privacy)},
${
  privacy
    ? `    dp_config=DPConfig(
        epsilon=${py(number(server.epsilon, "epsilon", 5.0))},
        delta=${py(number(server.delta, "delta", 1e-5))},
        max_grad_norm=${py(number(server.maxGradNorm, "Max grad norm", 1.0))},
    ),
`
    : ""
}    client_resources=${strategy.clientRessources === "Use GPU" ? `{"num_gpus": 1} if torch.cuda.is_available() else None` : "None"},
    shap_config=shap_config,
    local_epochs=${py(positive(model["Local epochs"], "Local epochs", 1))},
)`,
    `Train and test the model
pipeline = FLpipeline(name=f"pipeline_{run_id}", description="", server=server)
history = pipeline.server.run()
test_results = pipeline.auto_test()

print("AUC of the global model (initial model, then each round):", server.auc)
for result in test_results:
    print(result)
${privacy ? `print("Differential privacy:", server.dp_report)\n` : ""}${config.flShapNode ? `print("Federated SHAP:", server.federated_shap_result)\n` : ""}`,
    postTrainingCell(config, options, {
      task: "binary",
      modelSettings: { ...model, [POSITIVE_CLASS_WEIGHT]: classWeight },
      saveCall: {
        name: "save_nn_model",
        args: `server.global_model.model, {
    "class": "BinaryClassifier",
    "input_size": fl_dataset.size,
    "num_layers": num_layers,
    "hidden_size": hidden_size,
    "activation": "relu",
    "output": "logit (apply a sigmoid to get the probability)",
}`
      }
    })
  ]
}

// ---------------------------------------------------------------- XGBoost

const xgboostCells = (config, options) => {
  const model = config.flModelNode
  const strategy = config.flStrategyNode
  // names saved by the Model node, then the ones without prefix
  const setting = (name) => (isEmpty(model["xgb_" + name]) ? model[name] : model["xgb_" + name])
  const task = String(setting("task") || "binary").toLowerCase()
  if (task !== "binary") throw new Error(`The code of a ${task} XGBoost model cannot be generated: only binary models are supported`)

  return [
    importsCell(`from MEDfl.LearningManager.xgboost import XGBoostSimulationServer, XGBoostSimulationStrategy
from MEDfl.LearningManager.xgboost.data import dataloader_to_dmatrix
from MEDfl.LearningManager.xgboost.metrics import evaluate_predictions`),
    configCell(config, options),
    `${DATASET_CELL}

if len(feature_names) != fl_dataset.size:
    # MEDfl removed or changed columns
    feature_names = [f"f{i}" for i in range(fl_dataset.size)]`,
    `Create the strategy
xgb_params = {
    "objective": ${py(setting("objective") || "binary:logistic")},
    "eval_metric": ${py(isEmpty(setting("eval_metric")) ? "auc" : setting("eval_metric"))},
    "tree_method": ${py(setting("tree_method") || "hist")},
    "max_depth": ${py(positive(setting("max_depth"), "Max depth", 6))},
    "eta": ${py(positive(setting("eta"), "Eta", 0.1))},
    "subsample": ${py(positive(setting("subsample"), "Subsample", 1.0))},
    "colsample_bytree": ${py(positive(setting("colsample_bytree"), "Colsample by tree", 1.0))},
    "seed": ${py(number(setting("seed"), "Seed", 42))},
    "nthread": ${py(number(setting("nthread"), "Number of threads", 1))},
}
local_num_boost_round = ${py(positive(setting("local_num_boost_round"), "Local boosting rounds", 10))}
threshold = ${py(number(isEmpty(model.Threshold) ? model.threshold : model.Threshold, "Threshold", 0.5))}

strategy = XGBoostSimulationStrategy(
    mode="bagging",
    fraction_fit=${py(number(strategy["Training fraction"], "Training fraction"))},
    fraction_evaluate=${py(number(strategy["Evaluation fraction"], "Evaluation fraction"))},
    min_fit_clients=${py(number(strategy["Minimal used clients for training"], "Minimal used clients for training"))},
    min_evaluate_clients=${py(number(strategy["Minimal used clients for evaluation"], "Minimal used clients for evaluation"))},
    min_available_clients=${py(number(strategy["Minimal available clients"], "Minimal available clients"))},
    task="binary",
    num_classes=None,
    xgb_params=xgb_params,
    local_num_boost_round=local_num_boost_round,
    threshold=threshold,
    savingPath=None,
    save_on_rounds=1,
    total_rounds=num_rounds,
)
strategy.create_strategy()`,
    `Create the server
${shapCode(config.flShapNode, "tree", `    model_output="raw",\n`)}

server = XGBoostSimulationServer(
    strategy=strategy,
    num_rounds=num_rounds,
    fed_dataset=fl_dataset,
    task="binary",
    xgb_params=strategy.xgb_params,
    local_num_boost_round=local_num_boost_round,
    threshold=threshold,
    feature_names=feature_names,
    client_resources={"num_cpus": 1.0, "num_gpus": 0.0},
    shap_config=shap_config,
)`,
    `Train and test the model
history = server.run()
booster = strategy.current_booster
if booster is None:
    raise RuntimeError("The simulation did not produce a global model")

for round_results in strategy.round_history:
    print(round_results)

for index, testloader in enumerate(fl_dataset.testloaders[: len(fl_dataset.trainloaders)]):
    if testloader is None or len(testloader.dataset) == 0:
        continue
    dtest = dataloader_to_dmatrix(testloader, feature_names=feature_names)
    metrics = evaluate_predictions(
        task="binary",
        y_true=dtest.get_label(),
        y_pred_or_prob=booster.predict(dtest),
        threshold=threshold,
        num_features=int(dtest.num_col()),
    )
    print(f"Test of client {index}:", metrics)

print("Feature importance (gain):", booster.get_score(importance_type="gain"))
${config.flShapNode ? `print("Federated SHAP:", server.shap_results)\n` : ""}`,
    postTrainingCell(config, options, {
      task: "binary",
      modelSettings: model,
      saveCall: {
        name: "save_xgboost_model",
        args: `booster, {
    "num_classes": None,
    "threshold": threshold,
    "num_trees": int(strategy.current_num_trees),
    "booster_feature_names": feature_names,
    "xgb_params": xgb_params,
}`
      }
    })
  ]
}

// ---------------------------------------------------------------- hyperparameter optimization

const optimisationNotebook = (config, options) => {
  const dataset = config.masterDatasetNode
  const { missing, type, params } = buildOptimisationConfig(config.flOptimizeNode, config.flModelNode)
  if (missing.length) throw new Error(`Fill these Optimize node fields: ${missing.join(" · ")}`)
  const gridSearch = type === "gridSearch"

  return buildNotebook(`# MEDfl simulation: hyperparameter optimization\nScene **${options.sceneName}**, pipeline ${options.index + 1}: ${gridSearch ? "grid search" : "Optuna"}.`, [
    `Imports
import pandas as pd
from MEDfl.LearningManager.params_optimiser import ParamsOptimiser
from sklearn.model_selection import train_test_split`,
    `Configuration
dataset = ${py(required(dataset?.path, "Select a file in the Dataset node"))}
target = ${py(required(dataset?.target, "Select a target in the Dataset node"))}
params = ${py(params)}`,
    `Read the dataset
data = pd.read_csv(dataset)
X_train, X_test, y_train, y_test = train_test_split(data.drop(columns=[target]), data[target], test_size=0.2, random_state=42)
optimiser = ParamsOptimiser(X_train, y_train, X_test, y_test)`,
    gridSearch
      ? `Grid search
search = optimiser.perform_grid_search(params, scoring_metric=${py(config.flOptimizeNode.Metric)})
print("Best parameters:", search.best_params_)
print("Best score:", search.best_score_)`
      : `Optuna
study = optimiser.optuna_optimisation(direction=${py(config.flOptimizeNode["optimisation direction"])}, params=params)
print("Best parameters:", study.best_params)
print("Best score:", study.best_value)`,
    gridSearch
      ? null
      : `Plots
optimiser.plot_optimization_history().show()
optimiser.plot_param_importances().show()
optimiser.plot_parallel_coordinate().show()`
  ])
}

/**
 * @param {Object} config a configuration of the Run window (settings by node type, with the post-training entries)
 * @param {Object} context
 * @param {number} context.index index of the configuration
 * @param {number} context.configCount number of configurations of the scene
 * @param {string} context.sceneName
 * @param {string} context.modelsFolder folder of the saved models
 * @returns {{notebook: string, name: string, needsHelpers: boolean}} name: file name without extension;
 *   needsHelpers: HELPER_FILES must be copied in HELPERS_FOLDER, next to the notebook
 * @throws {Error} when a setting is missing, with a message for the user
 */
export const buildSimulationNotebook = (config, context) => {
  const pipeline = `pipeline${context.index + 1}`
  if (config?.flOptimizeNode) return { notebook: optimisationNotebook(config, context), name: `Optimization_${pipeline}`, needsHelpers: false }

  if (!config?.masterDatasetNode || !config.Network?.server || !config.Network.clients?.length || !config.flModelNode || !config.flStrategyNode) {
    throw new Error("the pipeline is not complete, it needs a Dataset, a Network (with a server and clients), a Model and an FL Strategy node")
  }
  const holdout = config.flHoldoutNode || null
  const threshold = config.flThresholdNode || null
  const saving = config.flModelSaving || {}
  const options = {
    ...context,
    holdout,
    threshold,
    saving,
    federatedHoldout: String(holdout?.mode || "").toLowerCase() === "federated",
    usesFinalModel: Boolean(asBool(saving.saveModel, true) || holdout || threshold),
    databaseFile: `Simulation_${pipeline}.db`
  }
  const isXgb = String(config.flModelNode.modelType || "nn").toLowerCase() === "xgboost"
  const cells = isXgb ? xgboostCells(config, options) : neuralNetworkCells(config, options)
  const title =
    `# MEDfl simulation: ${isXgb ? "XGBoost" : "neural network"}\n` +
    `Scene **${context.sceneName}**, pipeline ${context.index + 1}, dataset \`${baseName(config.masterDatasetNode.path || "")}\`.\n\n` +
    `Run the cells in order, with the Python environment of the MEDfl app.` +
    (options.usesFinalModel ? ` Keep the \`${HELPERS_FOLDER}\` folder next to this notebook: the post-training options use it.` : "")
  return { notebook: buildNotebook(title, cells), name: `Simulation_${pipeline}`, needsHelpers: options.usesFinalModel }
}
