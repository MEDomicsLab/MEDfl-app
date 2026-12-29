import { POSITIVE_CLASS_WEIGHT, positiveClassWeight } from "./flUtils"

const isEmpty = (value) => value === undefined || value === null || String(value).trim() === "" || (Array.isArray(value) && value.length === 0)

/**
 * Settings of an Optimize node, as flParamsOptim.py expects them
 * @param {Object} optimNode settings of the Optimize node
 * @param {Object} modelNode settings of the Model node: the search uses its class weight
 * @returns {{missing: string[], type: string, params: Object}} missing: names of the empty required fields (params is then undefined)
 */
export const buildOptimisationConfig = (optimNode, modelNode) => {
  // the node shows Grid Search until the user changes it, but saves the type only on change
  const type = optimNode["optimisation Type"] || "gridSearch"

  const missing = []
  const optunaRanges = ["Number of layers", "Hidden layers size", "Number of epochs", "Learning rate"]
  const requiredFields = type === "optunaCentral" ? ["Optimiser", "Number of trials", "optimisation direction"] : ["Metric", "Hidden dimentions", "Learning rate", "Max epochs"]
  if (type === "optunaCentral") {
    optunaRanges.forEach((range) => {
      const bounds = ["Min", "Max"].filter((bound) => isEmpty(optimNode[range]?.[bound]))
      if (bounds.length > 0) missing.push(`${range} (${bounds.join(", ")})`)
    })
  }
  requiredFields.forEach((field) => {
    if (isEmpty(optimNode[field])) missing.push(field)
  })
  const posWeight = positiveClassWeight(modelNode)
  if (!(posWeight > 0)) missing.push(`${POSITIVE_CLASS_WEIGHT} (Model node, greater than 0)`)
  if (missing.length > 0) return { missing, type }

  const range = (name) => ({ low: optimNode[name]["Min"], high: optimNode[name]["Max"] })
  let params
  switch (type) {
    case "optunaCentral":
      params = {
        num_layers: range("Number of layers"),
        hidden_size: range("Hidden layers size"),
        num_epochs: range("Number of epochs"),
        learning_rate: { ...range("Learning rate"), log: true },
        optimizer: optimNode["Optimiser"],
        n_trials: optimNode["Number of trials"],
        batch_size: { low: 8, high: 256 },
        pos_weight: posWeight
      }
      break

    case "gridSearch":
      params = {
        hidden_dim: optimNode["Hidden dimentions"].split(",").map(Number),
        lr: optimNode["Learning rate"].split(",").map(Number),
        pos_weight: [posWeight],
        max_epochs: optimNode["Max epochs"].split(",").map(Number)
      }
      break

    default:
      break
  }
  return { missing, type, params }
}
