// AntdFilterDemo.tsx - 用 antd 组件替换默认原生筛选控件
//
// 演示 CanvasTable 的 filterRenderers 能力：
//   1. 全局 filterRenderers：用 antd 的 Input/Select/InputNumber/DatePicker 替换默认原生控件
//   2. 逐列 column.filterRenderer：对特定列用自定义 antd 控件
//
// 渲染优先级：column.filterRenderer > 用户 filterRenderers[type] > 默认原生控件
/* eslint-disable react/prop-types -- 筛选渲染器 props 已由 FilterCellRenderer 类型完整约束，无需 prop-types 校验 */

import { CanvasTable, Column, FilterCellRenderer, FilterType } from "canvas-table-react";
import { DatePicker, Input, InputNumber, Select, Tag } from "antd";
import dayjs, { Dayjs } from "dayjs";
import { useCallback, useState } from "react";
import { Employee, generateEmployees } from "../const";

// ============================================================
// 1. 全局 filterRenderers：用 antd 组件替换默认原生控件
// ============================================================

/** 文本筛选 → antd Input */
const AntdTextFilter: FilterCellRenderer<Employee> = ({ value, onChange }) => (
  <Input
    size="small"
    placeholder="筛选..."
    allowClear
    value={value || ""}
    onChange={(e) => onChange(e.target.value || undefined)}
  />
);

/** 下拉筛选 → antd Select */
const AntdSelectFilter: FilterCellRenderer<Employee> = ({ column, value, onChange }) => (
  <Select
    size="small"
    placeholder="全部"
    allowClear
    style={{ width: "100%" }}
    value={value === undefined || value === null ? undefined : String(value)}
    onChange={(v) => onChange(v === undefined ? undefined : v)}
    options={column.filterOptions?.map((opt) => ({ label: opt.label, value: String(opt.value) }))}
  />
);

/** 数字筛选 → antd InputNumber */
const AntdNumberFilter: FilterCellRenderer<Employee> = ({ value, onChange }) => (
  <InputNumber
    size="small"
    placeholder="请输入数字"
    style={{ width: "100%" }}
    value={value === undefined || value === null ? null : Number(value)}
    onChange={(v) => onChange(v === null ? undefined : v)}
  />
);

/** 日期筛选 → antd DatePicker（value 是 dayjs，表格里是字符串，需转换） */
const AntdDateFilter: FilterCellRenderer<Employee> = ({ value, onChange }) => (
  <DatePicker
    size="small"
    style={{ width: "100%" }}
    value={value ? dayjs(String(value)) : null}
    onChange={(d: Dayjs | null) => onChange(d ? d.format("YYYY-MM-DD") : undefined)}
  />
);

/** 全局 antd 控件注册表 */
const antdFilterRenderers: Partial<Record<FilterType, FilterCellRenderer<Employee>>> = {
  text: AntdTextFilter,
  select: AntdSelectFilter,
  number: AntdNumberFilter,
  date: AntdDateFilter,
};

// ============================================================
// 2. 逐列自定义：对"薪资"列用带前缀的 InputNumber
// ============================================================

/** 薪资列自定义筛选：antd InputNumber 带 ¥ 前缀 */
const SalaryFilter: FilterCellRenderer<Employee> = ({ value, onChange }) => (
  <InputNumber
    size="small"
    prefix="¥"
    placeholder="薪资"
    style={{ width: "100%" }}
    value={value === undefined || value === null ? null : Number(value)}
    onChange={(v) => onChange(v === null ? undefined : v)}
  />
);

// ============================================================
// Demo 组件
// ============================================================

export function AntdFilterDemo() {
  const [data] = useState(() => generateEmployees(50));
  const [filterCount, setFilterCount] = useState(0);

  const columns: Column<Employee>[] = [
    {
      key: "selection",
      title: "",
      width: 45,
      fixed: "left",
      sortable: false,
      draggable: false,
      resizable: false,
      renderer: "checkbox",
    },
    {
      key: "id",
      title: "ID",
      width: 70,
      fixed: "left",
      align: "center",
      filterable: true,
      filterType: "number",
    },
    {
      key: "name",
      title: "姓名",
      width: 120,
      fixed: "left",
      filterable: true,
      filterType: "text",
    },
    {
      key: "age",
      title: "年龄",
      width: 100,
      align: "center",
      filterable: true,
      filterType: "number",
    },
    {
      key: "gender",
      title: "性别",
      width: 100,
      align: "center",
      filterable: true,
      filterType: "select",
      filterOptions: [
        { label: "男", value: "男" },
        { label: "女", value: "女" },
      ],
    },
    {
      key: "email",
      title: "邮箱",
      width: 200,
      filterable: true,
      filterType: "text",
    },
    {
      key: "mobile",
      title: "手机",
      width: 130,
      filterable: true,
      filterType: "text",
    },
    {
      key: "department",
      title: "部门",
      width: 120,
      filterable: true,
      filterType: "select",
      filterOptions: [
        { label: "技术部", value: "技术部" },
        { label: "产品部", value: "产品部" },
        { label: "设计部", value: "设计部" },
        { label: "运营部", value: "运营部" },
        { label: "市场部", value: "市场部" },
      ],
    },
    {
      key: "position",
      title: "职位",
      width: 130,
      filterable: true,
      filterType: "text",
    },
    {
      key: "salary",
      title: "薪资",
      width: 110,
      align: "right",
      filterable: true,
      filterType: "number",
      // 逐列自定义：用带 ¥ 前缀的 InputNumber
      filterRenderer: SalaryFilter,
      fixed: "right",
    },
    {
      key: "joinDate",
      title: "入职日期",
      width: 130,
      align: "center",
      filterable: true,
      filterType: "date",
    },
    {
      key: "status",
      title: "状态",
      width: 120,
      align: "center",
      filterable: true,
      filterType: "select",
      filterOptions: [
        { label: "在职", value: "在职" },
        { label: "试用", value: "试用" },
        { label: "离职", value: "离职" },
        { label: "休假", value: "休假" },
      ],
      fixed: "right",
    },
    {
      key: "address",
      title: "地址",
      width: 180,
      filterable: true,
      filterType: "text",
    },
    {
      key: "remark",
      title: "备注",
      width: 150,
      filterable: true,
      filterType: "text",
    },
  ];

  const handleFilterChange = useCallback((filters: Record<string, any>) => {
    const count = Object.keys(filters).filter((k) => filters[k]).length;
    setFilterCount(count);
    console.log("[AntdFilterDemo] filters changed:", filters);
  }, []);

  return (
    <div>
      <h3 style={{ padding: "6px 0", margin: 0 }}>🎛️ 用 antd 组件替换默认筛选控件</h3>
      <p style={{ color: "#666", fontSize: 13, margin: "4px 0 8px" }}>
        通过 <code>filterRenderers</code> 全局替换 + <code>column.filterRenderer</code> 逐列自定义，把默认原生控件换成
        antd 组件
        <Tag color="blue" style={{ marginLeft: 8 }}>
          当前筛选条件数：{filterCount}
        </Tag>
        <Tag color="green" style={{ marginLeft: 4 }}>
          总数据：{data.length}
        </Tag>
      </p>

      <CanvasTable<Employee>
        columns={columns}
        data={data}
        rowKey="id"
        height={450}
        showFilterRow={true}
        filterRenderers={antdFilterRenderers}
        onFilterChange={handleFilterChange}
      />

      <div style={{ marginTop: 12, padding: 12, background: "#f9f9f9", borderRadius: 4 }}>
        <h4 style={{ margin: "0 0 8px 0" }}>💡 本案例演示：</h4>
        <ul style={{ margin: 0, paddingLeft: 20, fontSize: 13 }}>
          <li>
            <b>全局替换</b>：通过 <code>filterRenderers</code> prop，把 text/select/number/date 全部换成 antd 的{" "}
            <code>Input</code> / <code>Select</code> / <code>InputNumber</code> / <code>DatePicker</code>
          </li>
          <li>
            <b>逐列自定义</b>：<b>薪资</b>列通过 <code>column.filterRenderer</code> 单独用了带 ¥ 前缀的{" "}
            <code>InputNumber</code>
          </li>
          <li>
            <b>渲染优先级</b>：<code>column.filterRenderer</code> &gt; 用户 <code>filterRenderers[type]</code> &gt;
            默认原生控件
          </li>
          <li>库本身零 UI 依赖，筛选控件可完全由业务方自定义</li>
        </ul>
      </div>
    </div>
  );
}

export default AntdFilterDemo;
