// GroupHeaderDemo.tsx - 多级表头（列分组）

import { CanvasTable, ColumnNode } from "canvas-table-react";
import { useState } from "react";
import { generateStudents, Student } from "../const";

export function GroupHeaderDemo() {
  const [data] = useState(() => generateStudents(200));

  // 多级表头定义
  const columnNodes: ColumnNode<Student>[] = [
    {
      key: "selection",
      title: "",
      width: 45,
      fixed: "left",
      sortable: false,
    },
    { key: "id", title: "ID", width: 70, fixed: "left" },
    { key: "name", title: "A-学生姓名", width: 150 },
    { key: "class", title: "A-所在班级", width: 150 },
    {
      title: "B-文科组",
      children: [
        { key: "chinese", title: "B-语文", width: 150 },
        { key: "english", title: "B-英语", width: 150 },
      ],
    },
    {
      title: "C-理科组",
      children: [
        { key: "math", title: "C-数学", width: 150 },
        {
          title: "C-理综分项",
          children: [
            { key: "physics", title: "C-物理", width: 150 },
            { key: "chemistry", title: "C-化学", width: 150 },
          ],
        },
      ],
    },
    { key: "total", title: "D-最终总分", width: 100, fixed: "right" },
  ];

  return (
    <div>
      <h3 style={{ padding: "6px 0", margin: 0 }}>📊 场景三：多级表头（列分组）</h3>
      <p style={{ color: "#666", fontSize: 13, margin: "4px 0 8px" }}>
        文科成绩（语文、英语）/ 理科成绩（数学、理综→物理/化学）/ 无分组列自动纵向跨满
      </p>

      <CanvasTable<Student>
        columns={columnNodes as any} // columnNodes 走 setColumnNodes
        data={data}
        rowKey="id"
        height={450}
        onSortChange={(key, dir) => console.log("[GroupHeader] sort:", key, dir)}
        rowCheck
        headerCheckbox
      />
    </div>
  );
}

export default GroupHeaderDemo;
