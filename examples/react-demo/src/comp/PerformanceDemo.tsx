// PerformanceDemo.tsx - 性能压测

import { CanvasTable, Column } from "canvas-table-react";
import { Button } from "antd";
import { useCallback, useMemo, useState } from "react";
import { Employee, generateEmployees } from "../const";

export function PerformanceDemo() {
  const [rowCount, setRowCount] = useState(100000);
  const [data, setData] = useState<Employee[]>([]);
  const [renderTime, setRenderTime] = useState(0);

  const columns: Column<Employee>[] = useMemo(
    () => [
      { key: "selection", title: "", width: 45, fixed: "left", sortable: false, renderer: "checkbox" },
      { key: "id", title: "ID", width: 70, fixed: "left" },
      { key: "name", title: "姓名", width: 120 },
      { key: "age", title: "年龄", width: 80 },
      { key: "gender", title: "性别", width: 70 },
      { key: "department", title: "部门", width: 120 },
      { key: "position", title: "职位", width: 130 },
      { key: "salary", title: "薪资", width: 100 },
      { key: "email", title: "邮箱", width: 250 },
      { key: "mobile", title: "手机", width: 140 },
      { key: "landline", title: "座机", width: 140 },
      { key: "joinDate", title: "入职日期", width: 120 },
      { key: "status", title: "状态", width: 80 },
      { key: "address", title: "地址", width: 280 },
      { key: "remark", title: "备注", width: 300 },
    ],
    []
  );

  const handleGenerate = useCallback(() => {
    const start = performance.now();
    const newData = generateEmployees(rowCount);
    const genTime = performance.now() - start;
    setData(newData);
    setRenderTime(genTime);
  }, [rowCount]);

  return (
    <div>
      <h3 style={{ padding: "6px 0", margin: 0 }}>⚡ 场景七：性能压测</h3>
      <div style={{ margin: "4px 0 8px", display: "flex", alignItems: "center", gap: 12 }}>
        <span>行数：</span>
        {[1000, 10000, 50000, 100000, 500000].map((n) => (
          <Button key={n} onClick={() => setRowCount(n)} type={rowCount === n ? "primary" : "default"} size="small">
            {n.toLocaleString()}
          </Button>
        ))}
        <Button onClick={handleGenerate} type="primary" size="small">
          生成数据并渲染
        </Button>
        {renderTime > 0 && (
          <span style={{ fontSize: 12, color: "#999" }}>
            数据生成耗时：{renderTime.toFixed(1)}ms | 共 {data.length.toLocaleString()} 行 × {columns.length} 列
          </span>
        )}
      </div>

      <CanvasTable<Employee> columns={columns} data={data} rowKey="id" height={500} />
    </div>
  );
}

export default PerformanceDemo;
