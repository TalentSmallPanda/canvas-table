// DynamicDataDemo.tsx - 动态增删数据

import { CanvasTable, Column } from "canvas-table-react";
import { Button } from "antd";
import { useCallback, useRef, useState } from "react";
import { Employee, generateEmployees } from "../const";

export function DynamicDataDemo() {
  const [data, setData] = useState(() => generateEmployees(10));
  const nextIdRef = useRef(11);

  const columns: Column<Employee>[] = [
    { key: "id", title: "ID", width: 70 },
    { key: "name", title: "姓名", width: 120, editable: true },
    { key: "age", title: "年龄", width: 80, editable: true },
    { key: "department", title: "部门", width: 120, editable: true },
    { key: "salary", title: "薪资", width: 100, editable: true },
    { key: "status", title: "状态", width: 80, editable: true },
  ];

  const addRow = useCallback(() => {
    const id = nextIdRef.current++;
    const newEmployee: Employee = {
      ...generateEmployees(1)?.[0],
      id,
      name: `新员工${id}`,
    };
    setData((prev) => [...prev, newEmployee]);
  }, []);

  const addBatch = useCallback(() => {
    const newRows: Employee[] = Array.from({ length: 100 }, (_, _i) => {
      const id = nextIdRef.current++;
      return {
        ...generateEmployees(1)?.[0],
        id,
        name: `新员工${id}`,
      };
    });
    setData((prev) => [...prev, ...newRows]);
  }, []);

  const removeFirst = useCallback(() => {
    setData((prev) => prev.slice(1));
  }, []);

  const removeLast = useCallback(() => {
    setData((prev) => prev.slice(0, -1));
  }, []);

  const clearAll = useCallback(() => {
    setData([]);
  }, []);

  return (
    <div>
      <h3 style={{ padding: "6px 0", margin: 0 }}>🔄 场景八：动态增删数据</h3>
      <div style={{ margin: "4px 0 8px", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <Button type="primary" size="small" onClick={addRow}>
          ➕ 添加一行
        </Button>
        <Button type="primary" size="small" onClick={addBatch}>
          ➕ 批量添加 100 行
        </Button>
        <Button size="small" onClick={removeFirst}>
          ⬆️ 删除第一行
        </Button>
        <Button size="small" onClick={removeLast}>
          ⬇️ 删除最后一行
        </Button>
        <Button danger size="small" onClick={clearAll}>
          🗑️ 清空
        </Button>
        <span style={{ fontSize: 12, color: "#999" }}>当前 {data.length} 行</span>
      </div>

      <CanvasTable<Employee>
        columns={columns}
        data={data}
        rowKey="id"
        height={400}
        onCellEdit={(rowIndex, colKey, _oldValue, value) => {
          setData((prev) => {
            const next = [...prev];
            next[rowIndex] = { ...next[rowIndex], [colKey]: value };
            return next;
          });
        }}
      />
    </div>
  );
}

export default DynamicDataDemo;
