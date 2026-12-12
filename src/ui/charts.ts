import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  LinearScale,
  Tooltip,
  type ChartConfiguration,
} from "chart.js";
import { byId } from "../lib/dom.ts";
import { onThemeChange } from "../state/theme.ts";
import type { GameSummary } from "../types.ts";

// Register only what we use, so the bundle stays small.
Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);

let ratingChart: Chart<"bar"> | undefined;
let popularityChart: Chart<"bar"> | undefined;
let lastData: { current: GameSummary; peers: GameSummary[] } | undefined;

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const shorten = (name: string) => (name.length > 22 ? `${name.slice(0, 21)}…` : name);

function config(
  games: GameSummary[],
  currentId: number,
  values: number[],
  label: string,
  options: { horizontal?: boolean; max?: number; format?: (n: number) => string },
): ChartConfiguration<"bar"> {
  const accent = css("--accent");
  const muted = css("--chart-muted");
  const text = css("--text-muted");
  const grid = css("--border");
  const valueAxis = { beginAtZero: true, max: options.max, grid: { color: grid }, ticks: { color: text } };
  const labelAxis = { grid: { display: false }, ticks: { color: text, autoSkip: false } };

  return {
    type: "bar",
    data: {
      labels: games.map((game) => shorten(game.name)),
      datasets: [
        {
          label,
          data: values,
          backgroundColor: games.map((game) => (game.id === currentId ? accent : muted)),
          borderRadius: 6,
          maxBarThickness: 36,
        },
      ],
    },
    options: {
      indexAxis: options.horizontal ? "y" : "x",
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 500 },
      scales: options.horizontal ? { x: valueAxis, y: labelAxis } : { x: labelAxis, y: valueAxis },
      plugins: {
        tooltip: {
          callbacks: {
            title: (items) => games[items[0]?.dataIndex ?? 0]?.name ?? "",
            label: (item) => `${label}: ${options.format ? options.format(item.parsed[options.horizontal ? "x" : "y"] ?? 0) : item.formattedValue}`,
          },
        },
      },
    },
  };
}

/** Compares the current game with the most popular games in its genres. */
export function renderCharts(current: GameSummary, peers: GameSummary[]) {
  lastData = { current, peers };
  const games = [current, ...peers.filter((game) => game.id !== current.id)].slice(0, 6);

  ratingChart?.destroy();
  popularityChart?.destroy();

  ratingChart = new Chart(
    byId<HTMLCanvasElement>("rating-chart"),
    config(games, current.id, games.map((g) => g.rating), "Rating", {
      max: 5,
      format: (n) => `${n.toFixed(2)} / 5`,
    }),
  );
  popularityChart = new Chart(
    byId<HTMLCanvasElement>("popularity-chart"),
    config(games, current.id, games.map((g) => g.added), "Players", {
      horizontal: true,
      format: (n) => n.toLocaleString(),
    }),
  );
}

onThemeChange(() => lastData && renderCharts(lastData.current, lastData.peers));
