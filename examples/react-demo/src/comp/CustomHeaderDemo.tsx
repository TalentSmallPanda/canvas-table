// CustomHeaderDemo.tsx - 自定义表头（headerRenderer + headerHitAreas + 列分组折叠）

import { CanvasTable, ColumnNode, HeaderCellProps, HeaderHitArea, HeaderClickPayload } from "canvas-table-react";
import { Button, Descriptions, Drawer, Modal } from "antd";
import { useMemo, useState } from "react";
import { generateStudents, Student } from "../const";

export function CustomHeaderDemo() {
  const [data] = useState(() => generateStudents(20));
  // 一级表头"成绩"分组是否折叠（隐藏两个二级表头）
  const [collapsed, setCollapsed] = useState(false);
  // 按钮A：打开 Modal 弹窗
  const [modalOpen, setModalOpen] = useState(false);
  // 按钮B：打开 Drawer 抽屉
  const [drawerOpen, setDrawerOpen] = useState(false);

  // 折叠按钮布局（相对分组表头左上角，画在右侧）
  const toggleBtn = { x: 0, y: 0, width: 24, height: 24 };

  // 一级表头渲染器：画标题 + 右侧减号/加号折叠按钮
  const groupHeaderRenderer = (
    ctx: CanvasRenderingContext2D,
    { x, y, width, height, title }: HeaderCellProps<Student>
  ) => {
    // 标题（左对齐）
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.85)";
    ctx.font = "500 13px sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(title, x + 8, y + height / 2);
    ctx.restore();

    // 折叠按钮（画在分组表头右侧）
    const bx = x + width - toggleBtn.width - 6;
    const by = y + (height - toggleBtn.height) / 2;
    ctx.save();
    ctx.fillStyle = collapsed ? "#52c41a" : "#fa8c16";
    ctx.beginPath();
    ctx.roundRect(bx, by, toggleBtn.width, toggleBtn.height, 4);
    ctx.fill();
    // 加号 / 减号
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    const cx = bx + toggleBtn.width / 2;
    const cy = by + toggleBtn.height / 2;
    // 横线（加号减号都有）
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy);
    ctx.lineTo(cx + 5, cy);
    ctx.stroke();
    // 竖线（仅加号有）
    if (collapsed) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 5);
      ctx.lineTo(cx, cy + 5);
      ctx.stroke();
    }
    ctx.restore();
  };

  // 两个按钮的布局（相对"姓名"列表头左上角）
  const btnA = { x: 8, y: 3, width: 60, height: 24 };
  const btnB = { x: 74, y: 3, width: 60, height: 24 };

  // "姓名"列表头渲染器：画两个按钮（按钮 A / 按钮 B）
  const nameHeaderRenderer = (ctx: CanvasRenderingContext2D, { x, y }: HeaderCellProps<Student>) => {
    const drawBtn = (btn: typeof btnA, label: string, color: string) => {
      ctx.save();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x + btn.x, y + btn.y, btn.width, btn.height, 4);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, x + btn.x + btn.width / 2, y + btn.y + btn.height / 2);
      ctx.restore();
    };
    drawBtn(btnA, "弹窗", "#1890ff");
    drawBtn(btnB, "抽屉", "#52c41a");
  };

  // "姓名"列表头命中区域：声明两个按钮为可点击区域
  const nameHeaderHitAreas = (): HeaderHitArea[] => [
    { id: "btnA", ...btnA },
    { id: "btnB", ...btnB },
  ];

  // 命中区域：声明折叠按钮为可点击区域
  const groupHeaderHitAreas = ({ width }: HeaderCellProps<Student>): HeaderHitArea[] => [
    {
      id: "toggle",
      x: width - toggleBtn.width - 6,
      y: (30 - toggleBtn.height) / 2,
      width: toggleBtn.width,
      height: toggleBtn.height,
    },
  ];

  // 表头点击：命中折叠按钮时切换折叠状态；按钮A 打开弹窗，按钮B 打开抽屉
  const handleHeaderClick = ({ area }: HeaderClickPayload<Student>) => {
    if (!area) return;
    switch (area.id) {
      case "toggle":
        setCollapsed((c) => !c);
        break;
      case "btnA":
        setModalOpen(true);
        break;
      case "btnB":
        setDrawerOpen(true);
        break;
    }
  };

  // 动态构建列：折叠时隐藏两个二级表头（用占位列保持分组宽度）
  const columnNodes = useMemo<ColumnNode<Student>[]>(() => {
    const scoreChildren: ColumnNode<Student>[] = collapsed
      ? [{ key: "chinese", title: "语文", width: 120 }]
      : [
          { key: "chinese", title: "语文", width: 120 },
          { key: "math", title: "数学", width: 120 },
        ];

    return [
      { key: "id", title: "ID", width: 70 },
      {
        key: "name",
        title: "姓名",
        width: 150,
        headerRenderer: nameHeaderRenderer,
        headerHitAreas: nameHeaderHitAreas,
        sortable: false,
      },
      {
        title: "成绩",
        headerRenderer: groupHeaderRenderer,
        headerHitAreas: groupHeaderHitAreas,
        children: scoreChildren,
      },
      { key: "english", title: "英语", width: 120 },
      { key: "total", title: "总分", width: 100 },
    ];
  }, [collapsed, groupHeaderRenderer, groupHeaderHitAreas, nameHeaderRenderer, nameHeaderHitAreas]);

  return (
    <div>
      <h3 style={{ padding: "6px 0", margin: 0 }}>🔘 自定义表头</h3>
      <p style={{ color: "#666", fontSize: 13, margin: "4px 0 8px" }}>
        通过 <code>headerRenderer</code> 在表头绘制自定义内容（按钮），配合 <code>headerHitAreas</code> 声明可点击区域，
        点击由 <code>onHeaderClick</code> 回调处理
      </p>

      <CanvasTable<Student>
        columns={columnNodes as any}
        data={data}
        rowKey="id"
        height={450}
        onHeaderClick={handleHeaderClick}
      />

      {/* 按钮A：Modal 弹窗 */}
      <Modal
        title="表头按钮 A"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={[
          <Button key="close" onClick={() => setModalOpen(false)}>
            关闭
          </Button>,
        ]}
      >
        <p>这是通过表头自定义按钮（headerRenderer + headerHitAreas）触发的 Modal 弹窗。</p>
        <p style={{ color: "#888", fontSize: 13 }}>点击「姓名」列表头中的蓝色按钮试试。</p>
      </Modal>

      {/* 按钮B：Drawer 抽屉 */}
      <Drawer title="列信息" open={drawerOpen} onClose={() => setDrawerOpen(false)} size={320}>
        <Descriptions column={1} size="small" bordered>
          <Descriptions.Item label="数据行数">{data.length}</Descriptions.Item>
          <Descriptions.Item label="列数">{columnNodes.length}</Descriptions.Item>
          <Descriptions.Item label="成绩分组">{collapsed ? "已折叠" : "已展开"}</Descriptions.Item>
        </Descriptions>
      </Drawer>
    </div>
  );
}

export default CustomHeaderDemo;
