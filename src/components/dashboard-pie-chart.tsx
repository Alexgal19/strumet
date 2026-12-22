'use client';

import React from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { ChartContainer } from '@/components/ui/chart';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  LabelList,
} from 'recharts';
import { useIsMobile } from '@/hooks/use-mobile';

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="rounded-lg border bg-background/95 p-2 shadow-sm">
        <div className="grid grid-cols-2 gap-x-2 gap-y-1.5">
          <div className="col-span-2">
            <span className="text-sm font-bold text-foreground">{label}</span>
          </div>
          {payload.map((p: any) => (
            <React.Fragment key={p.name || p.dataKey}>
              <div className="flex items-center gap-1.5">
                <div
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: p.stroke || p.payload.fill }}
                />
                <span className="text-xs font-medium text-muted-foreground">
                  {p.name}
                </span>
              </div>
              <span className="text-xs font-bold text-right text-foreground">
                {p.value}
              </span>
            </React.Fragment>
          ))}
        </div>
      </div>
    );
  }
  return null;
};

interface DashboardPieChartProps {
  data: any[];
  title: string;
  description: string;
}

export default function DashboardPieChart({
  data,
  title,
  description,
}: DashboardPieChartProps) {
  const isMobile = useIsMobile();
  return (
    <Card className="flex flex-col border shadow-sm glass-card">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-bold text-foreground">
          {title}
        </CardTitle>
        <CardDescription className="text-sm">{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col items-center justify-center p-2 sm:p-6">
        <ChartContainer config={{}} className="h-[240px] sm:h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Tooltip content={<CustomTooltip />} />
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={isMobile ? 70 : 90}
                innerRadius={isMobile ? 40 : 55}
                paddingAngle={2}
                cornerRadius={4}
                isAnimationActive={false}
                stroke="none"
              >
                {data.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={entry.fill}
                    className="hover:opacity-80 transition-opacity"
                  />
                ))}
                {!isMobile && (
                  <LabelList
                    dataKey="name"
                    position="outside"
                    formatter={(value: string, entry: any) =>
                      `${entry?.value ?? ''}`
                    }
                  />
                )}
              </Pie>
              {!isMobile && (
                <Legend
                  iconType="circle"
                  layout="vertical"
                  verticalAlign="middle"
                  align="right"
                  iconSize={10}
                  wrapperStyle={{ lineHeight: '1.8em', fontSize: '12px' }}
                  formatter={(value, entry: any) => (
                    <span className="text-muted-foreground text-xs pl-1 hover:text-primary transition-colors">
                      {value}{' '}
                      <span className="font-bold text-foreground ml-1">
                        {entry.payload?.value}
                      </span>
                    </span>
                  )}
                />
              )}
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>
        {/* Legenda dotykowa — na mobile jedyna czytelna forma opisu wykresu */}
        {isMobile && (
          <div className="mt-2 flex w-full flex-wrap justify-center gap-x-4 gap-y-1.5 sm:hidden">
            {data.map((entry, index) => (
              <span key={`legend-${index}`} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: entry.fill }} />
                <span>{entry.name}</span>
                <span className="font-bold text-foreground">{entry.value}</span>
              </span>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
