"use client";

import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import type { DsaDifficultyStats, TopicProgressStat } from "@/lib/utils/dsa";

interface DsaChartsProps {
  difficultyStats: DsaDifficultyStats;
  topicStats: TopicProgressStat[];
}

export function DsaCharts({ difficultyStats, topicStats }: DsaChartsProps) {
  if (difficultyStats.totalSolved === 0 && topicStats.length === 0) {
    return null;
  }

  const difficultyData = [
    { name: "Easy", count: difficultyStats.easy, color: "#8EA68E" },
    { name: "Medium", count: difficultyStats.medium, color: "#C48489" },
    { name: "Hard", count: difficultyStats.hard, color: "#7A5B6B" },
  ];

  const topTopics = topicStats.slice(0, 6);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {difficultyStats.totalSolved > 0 && (
        <Card tone="surface" className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Solved by Difficulty</CardTitle>
            <CardDescription>
              Distribution across your {difficultyStats.totalSolved} solved problems.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={difficultyData}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#7A6660", fontSize: 12 }}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#A39089", fontSize: 11 }}
                />
                <Tooltip
                  cursor={{ fill: "#FAF6F2" }}
                  contentStyle={{
                    backgroundColor: "#FFFDFB",
                    border: "1px solid #EADFD6",
                    borderRadius: "12px",
                    fontSize: "12px",
                    color: "#3D2E2A",
                  }}
                />
                <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={52}>
                  {difficultyData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {topTopics.length > 0 && (
        <Card
          tone="surface"
          className={
            difficultyStats.totalSolved > 0 ? "lg:col-span-7" : "lg:col-span-12"
          }
        >
          <CardHeader>
            <CardTitle>Topic-Wise Solved Count</CardTitle>
            <CardDescription>
              Your most practiced data structures &amp; algorithms topics.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topTopics}
                layout="vertical"
                margin={{ top: 0, right: 16, left: 16, bottom: 0 }}
              >
                <XAxis
                  type="number"
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#A39089", fontSize: 11 }}
                />
                <YAxis
                  type="category"
                  dataKey="topic"
                  width={120}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#7A6660", fontSize: 11 }}
                />
                <Tooltip
                  cursor={{ fill: "#FAF6F2" }}
                  contentStyle={{
                    backgroundColor: "#FFFDFB",
                    border: "1px solid #EADFD6",
                    borderRadius: "12px",
                    fontSize: "12px",
                    color: "#3D2E2A",
                  }}
                />
                <Bar
                  dataKey="solved"
                  name="Solved"
                  fill="#C48489"
                  radius={[0, 8, 8, 0]}
                  maxBarSize={20}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
