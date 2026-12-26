import React from "react"
import ReactECharts from "echarts-for-react"
import * as echarts from "echarts"
import { useTheme } from "../theme/themeContext"

// ECharts draws on a canvas, so the CSS theme does not reach it: the dark mode needs its own chart theme.
// Contrast on the dark surfaces (#2c2c2c): text 11:1, axis labels 6:1.
const DARK_TEXT = "#e6e6e6"
const DARK_AXIS = "#adadad"
const DARK_LINE = "#666666"
const DARK_GRID = "#3d3d3d"

const axis = {
  axisLine: { lineStyle: { color: DARK_LINE } },
  axisTick: { lineStyle: { color: DARK_LINE } },
  axisLabel: { color: DARK_AXIS },
  splitLine: { lineStyle: { color: DARK_GRID } },
  splitArea: { areaStyle: { color: ["rgba(255,255,255,0.02)", "rgba(255,255,255,0)"] } },
  nameTextStyle: { color: DARK_AXIS }
}

export const MEDFL_DARK_CHART_THEME = "medfl-dark"

let registered = false
const registerDarkTheme = () => {
  if (registered) return
  echarts.registerTheme(MEDFL_DARK_CHART_THEME, {
    // Brighter series colours, readable on a dark background
    color: ["#6ea8fe", "#3ccf91", "#ffc857", "#ff6b6b", "#b197fc", "#5bc8f5", "#ff9f6b", "#f48fb1", "#9be15d", "#cccccc"],
    backgroundColor: "transparent",
    textStyle: { color: DARK_TEXT },
    title: { textStyle: { color: DARK_TEXT }, subtextStyle: { color: DARK_AXIS } },
    legend: { textStyle: { color: DARK_TEXT }, pageTextStyle: { color: DARK_TEXT }, pageIconColor: DARK_TEXT, pageIconInactiveColor: DARK_LINE },
    tooltip: {
      backgroundColor: "#363636",
      borderColor: "#474747",
      textStyle: { color: DARK_TEXT },
      axisPointer: { lineStyle: { color: DARK_LINE }, crossStyle: { color: DARK_LINE }, shadowStyle: { color: "rgba(255,255,255,0.06)" } }
    },
    categoryAxis: axis,
    valueAxis: axis,
    logAxis: axis,
    timeAxis: axis,
    visualMap: { textStyle: { color: DARK_TEXT } },
    dataZoom: { textStyle: { color: DARK_AXIS }, borderColor: DARK_GRID, fillerColor: "rgba(110,168,254,0.15)", handleStyle: { color: DARK_AXIS } },
    toolbox: { iconStyle: { borderColor: DARK_AXIS } },
    markLine: { label: { color: DARK_TEXT } },
    graph: { label: { color: DARK_TEXT } },
    pie: { label: { color: DARK_TEXT } },
    gauge: { title: { color: DARK_TEXT }, detail: { color: DARK_TEXT } }
  })
  registered = true
}

const useDarkMode = () => {
  try {
    return useTheme().isDarkMode
  } catch (e) {
    // outside the ThemeProvider: keep the default light charts
    return false
  }
}

/**
 * Drop-in replacement for echarts-for-react that follows the app's dark mode.
 * In light mode the charts are unchanged (the default ECharts theme).
 */
export default function ThemedECharts(props) {
  const isDarkMode = useDarkMode()
  if (isDarkMode) registerDarkTheme()
  // the key re-creates the chart when the theme changes
  return <ReactECharts key={isDarkMode ? "dark" : "light"} theme={isDarkMode ? MEDFL_DARK_CHART_THEME : undefined} {...props} />
}
