// FilterDemo.tsx - 筛选功能演示

import { CanvasTable, Column } from "canvas-table-react";
import { Tag } from "antd";
import { useCallback, useState } from "react";
import { Employee, generateEmployees } from "../const";

export function FilterDemo() {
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
      width: 120,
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
      width: 100,
      align: "right",
      filterable: true,
      filterType: "number",
      fixed: "right",
    },
    {
      key: "joinDate",
      title: "入职日期",
      width: 150,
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
    console.log("[FilterDemo] filters changed:", filters);
  }, []);

  return (
    <div>
      <h3 style={{ padding: "6px 0", margin: 0 }}>🔍 筛选功能演示 — 支持文本/数字/下拉/范围筛选</h3>
      <p style={{ color: "#666", fontSize: 13, margin: "4px 0 8px" }}>
        功能：在表头下方添加筛选行，支持多种筛选类型（年龄/入职日期为范围筛选）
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
        onFilterChange={handleFilterChange}
      />

      <div style={{ marginTop: 12, padding: 12, background: "#f9f9f9", borderRadius: 4 }}>
        <h4 style={{ margin: "0 0 8px 0" }}>💡 使用说明：</h4>
        <ul style={{ margin: 0, paddingLeft: 20, fontSize: 13 }}>
          <li>在筛选行中输入文本、选择选项或输入数字进行筛选</li>
          <li>支持多列同时筛选，筛选条件之间是 AND 关系</li>
          <li>点击筛选控件的清除按钮可清除该列筛选条件</li>
          <li>筛选会实时影响表格显示的数据</li>
        </ul>
      </div>
    </div>
  );
}

export default FilterDemo;
