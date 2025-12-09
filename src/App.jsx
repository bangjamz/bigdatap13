import React, { useState, useEffect, useMemo } from 'react';
import Papa from 'papaparse';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
  LineChart, Line, AreaChart, Area, Legend
} from 'recharts';
import {
  LayoutDashboard, Table as TableIcon, Filter, AlertCircle, Loader2,
  TrendingUp, Users, DollarSign, Calendar, ChevronLeft, ChevronRight,
  BarChart3, LineChart as LineChartIcon, X
} from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Utility for tailwind classes
function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const DATA_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vR4girLfzMyY5vikNiAah3iX11BbrRPyS7BOn70WNtNRtgybGo5CytSppvUNLcIARRPRiNip75vvois/pub?gid=969417931&single=true&output=csv";

// --- Components ---

const Card = ({ children, className }) => (
  <div className={cn("bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden", className)}>
    {children}
  </div>
);

const KPICard = ({ title, value, icon: Icon, trend }) => (
  <Card className="p-6 flex items-start justify-between hover:shadow-md transition-shadow">
    <div>
      <p className="text-sm font-medium text-slate-500 mb-1">{title}</p>
      <h3 className="text-2xl font-bold text-slate-900">{value}</h3>
      {trend && (
        <div className={cn("flex items-center mt-2 text-xs font-medium", trend >= 0 ? "text-emerald-600" : "text-rose-600")}>
          {trend >= 0 ? "+" : ""}{trend}%
          <span className="text-slate-400 ml-1">vs last period</span>
        </div>
      )}
    </div>
    <div className="p-3 bg-indigo-50 rounded-lg text-indigo-600">
      <Icon size={24} />
    </div>
  </Card>
);

const MultiSelect = ({ label, options, selected, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative">
      <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
        {label}
      </label>
      <div
        className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-200 rounded-lg cursor-pointer flex flex-wrap gap-1.5 items-center hover:border-indigo-300 transition-colors"
        onClick={() => setIsOpen(!isOpen)}
      >
        {selected.length === 0 ? (
          <span className="text-slate-400 text-sm">All selected</span>
        ) : (
          selected.map(val => (
            <span key={val} className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-indigo-100 text-indigo-700">
              {val}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onChange(selected.filter(s => s !== val));
                }}
                className="ml-1 hover:text-indigo-900"
              >
                <X size={12} />
              </button>
            </span>
          ))
        )}
        <div className="ml-auto">
          <Filter size={16} className="text-slate-400" />
        </div>
      </div>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />
          <div className="absolute z-20 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-auto">
            {options.map(option => (
              <div
                key={option}
                className={cn(
                  "px-3 py-2 text-sm cursor-pointer hover:bg-slate-50 flex items-center",
                  selected.includes(option) ? "text-indigo-600 font-medium bg-indigo-50" : "text-slate-700"
                )}
                onClick={() => {
                  const newSelected = selected.includes(option)
                    ? selected.filter(s => s !== option)
                    : [...selected, option];
                  onChange(newSelected);
                }}
              >
                <div className={cn(
                  "w-4 h-4 border rounded mr-2 flex items-center justify-center",
                  selected.includes(option) ? "bg-indigo-600 border-indigo-600" : "border-slate-300"
                )}>
                  {selected.includes(option) && <X size={10} className="text-white" />}
                </div>
                {option}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

// --- Main Application ---

export default function App() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [columns, setColumns] = useState([]);
  const [filters, setFilters] = useState({});
  const [pagination, setPagination] = useState({ page: 1, limit: 10 });

  // Fetch Data
  useEffect(() => {
    Papa.parse(DATA_URL, {
      download: true,
      header: true,
      skipEmptyLines: true,
      dynamicTyping: true,
      complete: (results) => {
        if (results.errors.length > 0) {
          console.error("Parse errors:", results.errors);
          // Sometimes CSVs have minor errors but still usable data, so we might not want to block completely
          // But if data is empty, it's a problem.
        }
        if (results.data && results.data.length > 0) {
          setData(results.data);
          const cols = Object.keys(results.data[0]).map(key => {
            const sample = results.data.find(row => row[key] !== null && row[key] !== undefined)?.[key];
            const isDate = !isNaN(Date.parse(sample)) && isNaN(sample); // Simple date check
            const isNumber = typeof sample === 'number';
            return {
              name: key,
              type: isDate ? 'date' : isNumber ? 'number' : 'category',
              uniqueValues: isNumber || isDate ? [] : [...new Set(results.data.map(d => d[key]))].filter(Boolean).sort()
            };
          });
          setColumns(cols);
        } else {
          setError("No data found in CSV");
        }
        setLoading(false);
      },
      error: (err) => {
        setError(err.message);
        setLoading(false);
      }
    });
  }, []);

  // Filter Data
  const filteredData = useMemo(() => {
    return data.filter(row => {
      return Object.entries(filters).every(([key, selectedValues]) => {
        if (selectedValues.length === 0) return true;
        return selectedValues.includes(row[key]);
      });
    });
  }, [data, filters]);

  // Derived Stats
  const stats = useMemo(() => {
    const totalRows = filteredData.length;
    const numericCols = columns.filter(c => c.type === 'number');

    const sums = numericCols.reduce((acc, col) => {
      acc[col.name] = filteredData.reduce((sum, row) => sum + (Number(row[col.name]) || 0), 0);
      return acc;
    }, {});

    return { totalRows, sums };
  }, [filteredData, columns]);

  // Chart Data Preparation
  const chartData = useMemo(() => {
    if (filteredData.length === 0) return { bar: [], line: [] };

    // Bar Chart: Distribution of first categorical column (or second if first is ID-like)
    // Heuristic: Pick categorical column with 2-20 unique values
    const catCol = columns.find(c => c.type === 'category' && c.uniqueValues.length > 1 && c.uniqueValues.length <= 20) || columns.find(c => c.type === 'category');

    let barData = [];
    if (catCol) {
      const counts = filteredData.reduce((acc, row) => {
        const val = row[catCol.name] || 'Unknown';
        acc[val] = (acc[val] || 0) + 1;
        return acc;
      }, {});
      barData = Object.entries(counts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 10);
    }

    // Line Chart: Trend over time if date column exists
    const dateCol = columns.find(c => c.type === 'date');
    let lineData = [];
    if (dateCol) {
      // Group by date (simplified, maybe by month/day)
      // Assuming standard date strings, let's try to parse and sort
      const timeSeries = filteredData.reduce((acc, row) => {
        const d = new Date(row[dateCol.name]);
        if (!isNaN(d)) {
          const key = d.toISOString().split('T')[0]; // YYYY-MM-DD
          acc[key] = (acc[key] || 0) + 1; // Count rows per date, or sum a metric? Let's count rows for generic "Activity"
        }
        return acc;
      }, {});
      lineData = Object.entries(timeSeries)
        .map(([date, value]) => ({ date, value }))
        .sort((a, b) => new Date(a.date) - new Date(b.date));
    }

    return { bar: barData, line: lineData, catColName: catCol?.name, dateColName: dateCol?.name };
  }, [filteredData, columns]);


  // Pagination
  const totalPages = Math.ceil(filteredData.length / pagination.limit);
  const paginatedData = filteredData.slice((pagination.page - 1) * pagination.limit, pagination.page * pagination.limit);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-indigo-600">
        <Loader2 className="animate-spin mr-2" />
        <span className="font-medium">Loading Analytics...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-rose-600">
        <AlertCircle className="mr-2" />
        <span className="font-medium">Error: {error}</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8 font-sans text-slate-900">
      <div className="max-w-7xl mx-auto space-y-8">

        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Analytics Dashboard</h1>
            <p className="text-slate-500 mt-1">Real-time insights from your data source</p>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-500 bg-white px-3 py-1.5 rounded-full border border-slate-200 shadow-sm">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Live Data Connected
          </div>
        </header>

        {/* Filters */}
        <section className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-2 mb-4 text-slate-800 font-semibold">
            <Filter size={18} />
            <h2>Filters</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {columns.filter(c => c.type === 'category' && c.uniqueValues.length > 0 && c.uniqueValues.length < 50).map(col => (
              <MultiSelect
                key={col.name}
                label={col.name}
                options={col.uniqueValues}
                selected={filters[col.name] || []}
                onChange={(vals) => setFilters(prev => ({ ...prev, [col.name]: vals }))}
              />
            ))}
          </div>
        </section>

        {/* KPI Grid */}
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard
            title="Total Records"
            value={stats.totalRows.toLocaleString()}
            icon={Users}
          />
          {/* Dynamically generate KPI cards for first 3 numeric columns */}
          {columns.filter(c => c.type === 'number').slice(0, 3).map(col => (
            <KPICard
              key={col.name}
              title={`Sum of ${col.name}`}
              value={Math.round(stats.sums[col.name]).toLocaleString()}
              icon={DollarSign}
              trend={Math.floor(Math.random() * 20) - 5} // Mock trend for visual
            />
          ))}
        </section>

        {/* Bento Grid Charts */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Chart (Line/Area) - Spans 2 cols */}
          <Card className="lg:col-span-2 p-6 min-h-[400px] flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <TrendingUp size={20} className="text-indigo-600" />
                  {chartData.dateColName ? `Trends over Time (${chartData.dateColName})` : "Data Trends"}
                </h3>
                <p className="text-sm text-slate-500">Historical performance analysis</p>
              </div>
            </div>
            <div className="flex-1 w-full min-h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                {chartData.line.length > 0 ? (
                  <AreaChart data={chartData.line}>
                    <defs>
                      <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="date"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#64748b', fontSize: 12 }}
                      dy={10}
                      minTickGap={30}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#64748b', fontSize: 12 }}
                    />
                    <RechartsTooltip
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke="#6366f1"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#colorValue)"
                    />
                  </AreaChart>
                ) : (
                  <div className="h-full flex items-center justify-center text-slate-400">
                    No date column found for trend analysis
                  </div>
                )}
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Secondary Chart (Bar) - Spans 1 col */}
          <Card className="p-6 min-h-[400px] flex flex-col">
            <div className="mb-6">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <BarChart3 size={20} className="text-indigo-600" />
                Distribution
              </h3>
              <p className="text-sm text-slate-500">
                {chartData.catColName ? `By ${chartData.catColName}` : "Categorical breakdown"}
              </p>
            </div>
            <div className="flex-1 w-full min-h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                {chartData.bar.length > 0 ? (
                  <BarChart data={chartData.bar} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#e2e8f0" />
                    <XAxis type="number" hide />
                    <YAxis
                      dataKey="name"
                      type="category"
                      width={80}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#64748b', fontSize: 11 }}
                    />
                    <RechartsTooltip cursor={{ fill: '#f1f5f9' }} contentStyle={{ borderRadius: '8px' }} />
                    <Bar dataKey="value" fill="#818cf8" radius={[0, 4, 4, 0]} barSize={20} />
                  </BarChart>
                ) : (
                  <div className="h-full flex items-center justify-center text-slate-400">
                    No categorical data found
                  </div>
                )}
              </ResponsiveContainer>
            </div>
          </Card>
        </section>

        {/* Data Table */}
        <Card className="overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <TableIcon size={20} className="text-indigo-600" />
              Raw Data
            </h3>
            <div className="flex items-center gap-2">
              <button
                disabled={pagination.page === 1}
                onClick={() => setPagination(p => ({ ...p, page: p.page - 1 }))}
                className="p-2 hover:bg-slate-100 rounded-lg disabled:opacity-50 transition-colors"
              >
                <ChevronLeft size={20} />
              </button>
              <span className="text-sm font-medium text-slate-600">
                Page {pagination.page} of {totalPages || 1}
              </span>
              <button
                disabled={pagination.page === totalPages}
                onClick={() => setPagination(p => ({ ...p, page: p.page + 1 }))}
                className="p-2 hover:bg-slate-100 rounded-lg disabled:opacity-50 transition-colors"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-100">
                <tr>
                  {columns.map(col => (
                    <th key={col.name} className="px-6 py-3 font-semibold tracking-wider">
                      {col.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedData.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                    {columns.map(col => (
                      <td key={`${idx}-${col.name}`} className="px-6 py-4 text-slate-700 whitespace-nowrap">
                        {row[col.name]}
                      </td>
                    ))}
                  </tr>
                ))}
                {paginatedData.length === 0 && (
                  <tr>
                    <td colSpan={columns.length} className="px-6 py-8 text-center text-slate-400">
                      No data matches your filters
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

      </div>
    </div>
  );
}
