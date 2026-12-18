// ============================================================
// 数据类型定义
// ============================================================

export interface Employee {
  id: number;
  name: string;
  age: number;
  gender: string;
  email: string;
  mobile: string;
  landline: string;
  department: string;
  position: string;
  salary: number;
  joinDate: string;
  status: string;
  address: string;
  remark: string;
}

export interface Department {
  id: number;
  name: string;
  headCount: number;
  budget: number;
  manager: string;
  established: number;
  location: string;
  children?: Department[];
}

export interface Student {
  id: number;
  name: string;
  class: string;
  chinese: string | number;
  math: string | number;
  english: string | number;
  physics: string | number;
  chemistry: string | number;
  total: string | number;
}

// ============================================================
// 模拟数据生成
// ============================================================

export const departments = ["技术部", "产品部", "设计部", "运营部", "市场部", "人事部", "财务部"];
export const positions = ["初级工程师", "中级工程师", "高级工程师", "技术专家", "架构师", "总监"];
export const statuses = ["在职", "试用", "离职", "休假"];
export const genders = ["男", "女"];
export const cities = ["北京", "上海", "广州", "深圳", "杭州", "成都", "武汉", "南京"];

export function generateEmployees(count: number): Employee[] {
  const employees: Employee[] = [];
  for (let i = 0; i < count; i++) {
    employees.push({
      id: i + 1,
      name: `员工${String(i + 1).padStart(4, "0")}`,
      age: 22 + (i % 20),
      gender: genders[i % 2],
      email: `employee${i + 1}@company.com`,
      mobile: `138${String(Math.floor(Math.random() * 100000000)).padStart(8, "0")}`,
      landline: `010-${String(Math.floor(Math.random() * 100000000)).padStart(8, "0")}`,
      department: departments[i % departments.length],
      position: positions[i % positions.length],
      salary: 8000 + Math.floor(Math.random() * 42000),
      joinDate: `${2018 + (i % 6)}-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 28) + 1).padStart(2, "0")}`,
      status: statuses[i % statuses.length],
      address: `${cities[i % cities.length]}市某某区某某路${i + 1}号`,
      remark: i % 3 === 0 ? `这是一段比较长的备注信息，用于测试文本截断和 tooltip 显示效果，序号 ${i + 1}` : "",
    });
  }
  return employees;
}

export function generateTreeData(): Department[] {
  return [
    {
      id: 1,
      name: "集团总部",
      headCount: 500,
      budget: 5000,
      manager: "张总",
      established: 2001,
      location: "北京",
      children: [
        {
          id: 11,
          name: "技术中心",
          headCount: 200,
          budget: 2000,
          manager: "李总监",
          established: 2005,
          location: "北京",
          children: [
            {
              id: 111,
              name: "前端组",
              headCount: 60,
              budget: 600,
              manager: "王经理",
              established: 2010,
              location: "北京",
              children: [
                {
                  id: 1111,
                  name: "React 小组",
                  headCount: 25,
                  budget: 250,
                  manager: "赵组长",
                  established: 2018,
                  location: "北京",
                },
                {
                  id: 1112,
                  name: "Vue 小组",
                  headCount: 20,
                  budget: 200,
                  manager: "钱组长",
                  established: 2016,
                  location: "北京",
                },
                {
                  id: 1113,
                  name: "基础架构小组",
                  headCount: 15,
                  budget: 150,
                  manager: "孙组长",
                  established: 2015,
                  location: "北京",
                },
              ],
            },
            {
              id: 112,
              name: "后端组",
              headCount: 80,
              budget: 800,
              manager: "周经理",
              established: 2008,
              location: "北京",
              children: [
                {
                  id: 1121,
                  name: "Java 小组",
                  headCount: 40,
                  budget: 400,
                  manager: "吴组长",
                  established: 2012,
                  location: "北京",
                },
                {
                  id: 1122,
                  name: "Go 小组",
                  headCount: 25,
                  budget: 250,
                  manager: "郑组长",
                  established: 2019,
                  location: "北京",
                },
                {
                  id: 1123,
                  name: "数据库小组",
                  headCount: 15,
                  budget: 150,
                  manager: "冯组长",
                  established: 2013,
                  location: "北京",
                },
              ],
            },
            {
              id: 113,
              name: "测试组",
              headCount: 30,
              budget: 300,
              manager: "陈经理",
              established: 2011,
              location: "北京",
            },
            {
              id: 114,
              name: "DevOps 组",
              headCount: 30,
              budget: 300,
              manager: "卫经理",
              established: 2017,
              location: "北京",
            },
          ],
        },
        {
          id: 12,
          name: "产品中心",
          headCount: 100,
          budget: 1000,
          manager: "刘总监",
          established: 2006,
          location: "北京",
          children: [
            {
              id: 121,
              name: "B端产品组",
              headCount: 40,
              budget: 400,
              manager: "杨经理",
              established: 2014,
              location: "北京",
            },
            {
              id: 122,
              name: "C端产品组",
              headCount: 35,
              budget: 350,
              manager: "黄经理",
              established: 2015,
              location: "北京",
            },
            {
              id: 123,
              name: "数据产品组",
              headCount: 25,
              budget: 250,
              manager: "朱经理",
              established: 2018,
              location: "北京",
            },
          ],
        },
        {
          id: 13,
          name: "设计中心",
          headCount: 60,
          budget: 600,
          manager: "何总监",
          established: 2009,
          location: "北京",
          children: [
            {
              id: 131,
              name: "UI 设计组",
              headCount: 30,
              budget: 300,
              manager: "高经理",
              established: 2013,
              location: "北京",
            },
            {
              id: 132,
              name: "UX 研究组",
              headCount: 30,
              budget: 300,
              manager: "林经理",
              established: 2016,
              location: "北京",
            },
          ],
        },
        {
          id: 14,
          name: "行政部",
          headCount: 40,
          budget: 400,
          manager: "罗总监",
          established: 2002,
          location: "北京",
        },
        {
          id: 15,
          name: "财务部",
          headCount: 50,
          budget: 500,
          manager: "梁总监",
          established: 2001,
          location: "北京",
        },
        {
          id: 16,
          name: "人力资源部",
          headCount: 50,
          budget: 500,
          manager: "宋总监",
          established: 2003,
          location: "北京",
        },
      ],
    },
    {
      id: 2,
      name: "华东分公司",
      headCount: 300,
      budget: 3000,
      manager: "马总",
      established: 2010,
      location: "上海",
      children: [
        {
          id: 21,
          name: "技术部",
          headCount: 120,
          budget: 1200,
          manager: "许总监",
          established: 2011,
          location: "上海",
        },
        {
          id: 22,
          name: "销售部",
          headCount: 100,
          budget: 1000,
          manager: "韩总监",
          established: 2010,
          location: "上海",
        },
        {
          id: 23,
          name: "运营部",
          headCount: 80,
          budget: 800,
          manager: "唐总监",
          established: 2012,
          location: "上海",
        },
      ],
    },
    {
      id: 3,
      name: "华南分公司",
      headCount: 200,
      budget: 2000,
      manager: "冯总",
      established: 2012,
      location: "深圳",
      children: [
        {
          id: 31,
          name: "技术部",
          headCount: 80,
          budget: 800,
          manager: "董总监",
          established: 2013,
          location: "深圳",
        },
        {
          id: 32,
          name: "销售部",
          headCount: 70,
          budget: 700,
          manager: "萧总监",
          established: 2012,
          location: "深圳",
        },
        {
          id: 33,
          name: "运营部",
          headCount: 50,
          budget: 500,
          manager: "程总监",
          established: 2014,
          location: "深圳",
        },
      ],
    },
  ];
}

export function generateStudents(count: number): Student[] {
  return Array.from({ length: count }, (_, i) => {
    const chinese = 60 + Math.floor(Math.random() * 40);
    const math = (Math.random() * 100).toFixed(2);
    const english = 55 + Math.floor(Math.random() * 45);
    const physics = 45 + Math.floor(Math.random() * 55);
    const chemistry = 50 + Math.floor(Math.random() * 50);
    const total = chinese + parseFloat(math) + english + physics + chemistry;

    return {
      id: i + 1,
      name: `A-学生${String(i + 1).padStart(3, "0")}`,
      class: `A-${Math.floor(i / 50) + 1}班`,
      chinese: `B-${chinese}`,
      english: `B-${english}`,
      math: `C-${math}`,
      physics: `C-${physics}`,
      chemistry: `C-${chemistry}`,
      total: `D-${total.toFixed(2)}`,
    };
  });
}

export interface Product {
  id: number;
  name: string;
  price: number;
  quantity: number;
  amount: number;
  category: string;
  origin: string;
  supplier: string;
  stock: number;
  sales: number;
  rating: string;
  status: string;
}

const fruitNames = ["苹果", "香蕉", "橙子", "葡萄", "西瓜", "草莓", "樱桃"];
const origins = ["山东", "广东", "江西", "新疆", "河南", "辽宁"];
const suppliers = ["鲜果供应商 A", "鲜果供应商 B", "鲜果供应商 C", "鲜果供应商 D", "鲜果供应商 E", "鲜果供应商 F"];

/**
 * 生成产品测试数据
 * @param count 生成数据的数量
 */
export function generateProducts(count: number = 20): Product[] {
  const products: Product[] = [];
  for (let i = 0; i < count; i++) {
    const price = 3 + (i % 33); // 3-35 之间
    const quantity = 4 + (i % 22); // 4-25 之间
    products.push({
      id: i + 1,
      name: fruitNames[i % fruitNames.length],
      price,
      quantity,
      amount: price * quantity,
      category: "水果",
      origin: origins[i % origins.length],
      supplier: suppliers[i % suppliers.length],
      stock: 200 + Math.floor(Math.random() * 800),
      sales: 80 + Math.floor(Math.random() * 420),
      rating: (4.3 + (i % 7) * 0.1).toFixed(2),
      status: "在售",
    });
  }
  return products;
}
