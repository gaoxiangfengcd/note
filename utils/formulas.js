// 医学公式数据源
// 每个公式:
//   id           唯一标识
//   name         中文名(展示在列表)
//   pinyinInitial 首字母(用于 A~Z 索引)
//   category     所属科室
//   summary      一句话说明
//   inputs       字段数组 [{ key, label, unit, type: "number"|"select", options?, min?, max? }]
//   compute(vals)  返回 { value: 数字或字符串, unit, level?, interpretation?, formula? }

function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function yesNo(label, key) {
  return {
    key,
    label,
    type: "select",
    options: [
      { value: 0, label: "否" },
      { value: 1, label: "是" }
    ]
  };
}

function bounded(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

const FORMULAS = [
  {
    id: "bmi",
    name: "BMI 体重指数",
    pinyinInitial: "B",
    category: "通用公式",
    summary: "评估成人体重是否偏轻/正常/超重/肥胖",
    inputs: [
      { key: "height", label: "身高", unit: "cm", type: "number", min: 50, max: 260 },
      { key: "weight", label: "体重", unit: "kg", type: "number", min: 2, max: 400 }
    ],
    compute({ height, weight }) {
      const h = Number(height) / 100;
      const w = Number(weight);
      if (!h || !w) return { error: "请输入身高和体重" };
      const value = w / (h * h);
      let level = "";
      if (value < 18.5) level = "偏瘦";
      else if (value < 24) level = "正常";
      else if (value < 28) level = "超重";
      else level = "肥胖";
      return {
        value: value.toFixed(1),
        unit: "kg/m²",
        level,
        interpretation: "参考:<18.5 偏瘦;18.5–23.9 正常;24–27.9 超重;≥28 肥胖(中国标准)",
        formula: "BMI = 体重(kg) / 身高(m)²"
      };
    }
  },
  {
    id: "bsa",
    name: "BSA 体表面积(Mosteller)",
    pinyinInitial: "B",
    category: "通用公式",
    summary: "用于化疗剂量、心排出指数计算",
    inputs: [
      { key: "height", label: "身高", unit: "cm", type: "number", min: 50, max: 260 },
      { key: "weight", label: "体重", unit: "kg", type: "number", min: 2, max: 400 }
    ],
    compute({ height, weight }) {
      const h = Number(height);
      const w = Number(weight);
      if (!h || !w) return { error: "请输入身高和体重" };
      const value = Math.sqrt((h * w) / 3600);
      return {
        value: value.toFixed(2),
        unit: "m²",
        interpretation: "Mosteller 公式",
        formula: "BSA = √(身高cm × 体重kg / 3600)"
      };
    }
  },
  {
    id: "egfr-ckd-epi",
    name: "eGFR 肾小球滤过率(CKD-EPI 2021)",
    pinyinInitial: "E",
    category: "肾脏病学",
    summary: "评估肾功能(不区分种族)",
    inputs: [
      { key: "scr", label: "血清肌酐 Scr", unit: "μmol/L", type: "number", min: 10, max: 2000 },
      { key: "age", label: "年龄", unit: "岁", type: "number", min: 1, max: 120 },
      { key: "sex", label: "性别", type: "select", options: [{ value: "male", label: "男" }, { value: "female", label: "女" }] }
    ],
    compute({ scr, age, sex }) {
      const cr = Number(scr) / 88.4; // μmol/L -> mg/dL
      const a = Number(age);
      if (!cr || !a || !sex) return { error: "请填写完整信息" };
      const kappa = sex === "female" ? 0.7 : 0.9;
      const alpha = sex === "female" ? -0.241 : -0.302;
      const minTerm = Math.pow(Math.min(cr / kappa, 1), alpha);
      const maxTerm = Math.pow(Math.max(cr / kappa, 1), -1.2);
      const sexFactor = sex === "female" ? 1.012 : 1;
      const value = 142 * minTerm * maxTerm * Math.pow(0.9938, a) * sexFactor;
      let level = "";
      if (value >= 90) level = "G1 正常或升高";
      else if (value >= 60) level = "G2 轻度下降";
      else if (value >= 45) level = "G3a 轻中度";
      else if (value >= 30) level = "G3b 中重度";
      else if (value >= 15) level = "G4 重度下降";
      else level = "G5 肾衰竭";
      return {
        value: value.toFixed(1),
        unit: "mL/min/1.73m²",
        level,
        interpretation: "CKD 分期:G1≥90, G2 60–89, G3a 45–59, G3b 30–44, G4 15–29, G5<15",
        formula: "CKD-EPI 2021 (无种族修正版)"
      };
    }
  },
  {
    id: "ccr-cockcroft",
    name: "肌酐清除率(Cockcroft-Gault)",
    pinyinInitial: "J",
    category: "肾脏病学",
    summary: "常用于药物剂量调整",
    inputs: [
      { key: "age", label: "年龄", unit: "岁", type: "number", min: 1, max: 120 },
      { key: "weight", label: "体重", unit: "kg", type: "number", min: 2, max: 400 },
      { key: "scr", label: "血清肌酐 Scr", unit: "μmol/L", type: "number", min: 10, max: 2000 },
      { key: "sex", label: "性别", type: "select", options: [{ value: "male", label: "男" }, { value: "female", label: "女" }] }
    ],
    compute({ age, weight, scr, sex }) {
      const a = Number(age);
      const w = Number(weight);
      const cr = Number(scr);
      if (!a || !w || !cr || !sex) return { error: "请填写完整信息" };
      // 使用 μmol/L 版本公式:CrCl = (140 - 年龄) × 体重 / (0.818 × Scr),女性 × 0.85
      let value = ((140 - a) * w) / (0.818 * cr);
      if (sex === "female") value *= 0.85;
      return {
        value: value.toFixed(1),
        unit: "mL/min",
        formula: "CrCl = (140−年龄) × 体重(kg) / (0.818 × Scr μmol/L),女性 × 0.85"
      };
    }
  },
  {
    id: "gcs",
    name: "GCS 格拉斯哥昏迷评分",
    pinyinInitial: "G",
    category: "神经病学",
    summary: "评估意识障碍程度",
    inputs: [
      {
        key: "eye",
        label: "睁眼反应 E",
        type: "select",
        options: [
          { value: 4, label: "4 自主睁眼" },
          { value: 3, label: "3 呼唤睁眼" },
          { value: 2, label: "2 疼痛睁眼" },
          { value: 1, label: "1 无睁眼" }
        ]
      },
      {
        key: "verbal",
        label: "语言反应 V",
        type: "select",
        options: [
          { value: 5, label: "5 定向正常" },
          { value: 4, label: "4 定向障碍" },
          { value: 3, label: "3 不当用词" },
          { value: 2, label: "2 只能发音" },
          { value: 1, label: "1 无发音" }
        ]
      },
      {
        key: "motor",
        label: "运动反应 M",
        type: "select",
        options: [
          { value: 6, label: "6 按指令动作" },
          { value: 5, label: "5 疼痛定位" },
          { value: 4, label: "4 疼痛回缩" },
          { value: 3, label: "3 异常屈曲" },
          { value: 2, label: "2 异常伸直" },
          { value: 1, label: "1 无反应" }
        ]
      }
    ],
    compute({ eye, verbal, motor }) {
      const e = Number(eye);
      const v = Number(verbal);
      const m = Number(motor);
      if (!e || !v || !m) return { error: "请选择 E/V/M 三项" };
      const total = e + v + m;
      let level = "";
      if (total >= 13) level = "轻度(13–15)";
      else if (total >= 9) level = "中度(9–12)";
      else level = "重度(≤8),考虑气道保护";
      return {
        value: total,
        unit: "分",
        level,
        interpretation: `E${e} + V${v} + M${m} = ${total}`,
        formula: "GCS = 睁眼(E) + 语言(V) + 运动(M),满分 15"
      };
    }
  },
  {
    id: "qsofa",
    name: "qSOFA 快速脓毒症筛查",
    pinyinInitial: "Q",
    category: "急重症医学",
    summary: "床旁快速判断脓毒症高危患者",
    inputs: [
      { key: "gcs", label: "GCS < 15", type: "select", options: [{ value: 0, label: "否" }, { value: 1, label: "是" }] },
      { key: "rr", label: "呼吸频率 ≥ 22 次/分", type: "select", options: [{ value: 0, label: "否" }, { value: 1, label: "是" }] },
      { key: "sbp", label: "收缩压 ≤ 100 mmHg", type: "select", options: [{ value: 0, label: "否" }, { value: 1, label: "是" }] }
    ],
    compute({ gcs, rr, sbp }) {
      const total = Number(gcs || 0) + Number(rr || 0) + Number(sbp || 0);
      const level = total >= 2 ? "≥2 分,脓毒症高危,建议 SOFA 全面评估" : "<2 分,风险较低";
      return {
        value: total,
        unit: "分",
        level,
        formula: "qSOFA = 意识改变 + 呼吸急促 + 低血压,任一 1 分"
      };
    }
  },
  {
    id: "chads-vasc",
    name: "CHA₂DS₂-VASc 房颤卒中风险",
    pinyinInitial: "C",
    category: "心血管病学",
    summary: "指导非瓣膜性房颤抗凝决策",
    inputs: [
      { key: "chf", label: "充血性心衰(1)", type: "select", options: [{ value: 0, label: "无" }, { value: 1, label: "有" }] },
      { key: "htn", label: "高血压(1)", type: "select", options: [{ value: 0, label: "无" }, { value: 1, label: "有" }] },
      { key: "age", label: "年龄 ≥75(2)/ 65–74(1)", type: "select", options: [{ value: 0, label: "<65" }, { value: 1, label: "65–74" }, { value: 2, label: "≥75" }] },
      { key: "dm", label: "糖尿病(1)", type: "select", options: [{ value: 0, label: "无" }, { value: 1, label: "有" }] },
      { key: "stroke", label: "既往卒中/TIA/血栓栓塞(2)", type: "select", options: [{ value: 0, label: "无" }, { value: 2, label: "有" }] },
      { key: "vasc", label: "血管疾病(1)", type: "select", options: [{ value: 0, label: "无" }, { value: 1, label: "有" }] },
      { key: "sex", label: "女性(1)", type: "select", options: [{ value: 0, label: "男" }, { value: 1, label: "女" }] }
    ],
    compute(v) {
      const total = ["chf", "htn", "age", "dm", "stroke", "vasc", "sex"].reduce((s, k) => s + Number(v[k] || 0), 0);
      let level = "";
      if (total === 0) level = "0 分,年卒中风险 ≈ 0%,可不抗凝";
      else if (total === 1) level = "1 分,可考虑抗凝(女性单一 1 分除外)";
      else level = `≥2 分,推荐口服抗凝药`;
      return {
        value: total,
        unit: "分",
        level,
        formula: "C(1)H(1)A₂(2)D(1)S₂(2)-V(1)A(1)Sc(1),满分 9"
      };
    }
  },
  {
    id: "map",
    name: "MAP 平均动脉压",
    pinyinInitial: "M",
    category: "心血管病学",
    summary: "估算组织灌注压力",
    inputs: [
      { key: "sbp", label: "收缩压 SBP", unit: "mmHg", type: "number", min: 30, max: 300 },
      { key: "dbp", label: "舒张压 DBP", unit: "mmHg", type: "number", min: 10, max: 200 }
    ],
    compute({ sbp, dbp }) {
      const s = num(sbp);
      const d = num(dbp);
      if (!s || !d) return { error: "请输入收缩压和舒张压" };
      const value = (s + 2 * d) / 3;
      return {
        value: value.toFixed(0),
        unit: "mmHg",
        level: value < 65 ? "偏低,需结合休克/灌注评估" : "通常可接受",
        formula: "MAP = (SBP + 2 × DBP) / 3"
      };
    }
  },
  {
    id: "anion-gap",
    name: "阴离子间隙 AG",
    pinyinInitial: "Y",
    category: "电解质与酸碱",
    summary: "辅助判断代谢性酸中毒类型",
    inputs: [
      { key: "na", label: "钠 Na", unit: "mmol/L", type: "number", min: 80, max: 200 },
      { key: "cl", label: "氯 Cl", unit: "mmol/L", type: "number", min: 50, max: 160 },
      { key: "hco3", label: "碳酸氢根 HCO3", unit: "mmol/L", type: "number", min: 1, max: 60 }
    ],
    compute({ na, cl, hco3 }) {
      const value = num(na) - num(cl) - num(hco3);
      if (!num(na) || !num(cl) || !num(hco3)) return { error: "请输入 Na、Cl、HCO3" };
      let level = "正常范围";
      if (value > 16) level = "升高,考虑高 AG 代谢性酸中毒";
      else if (value < 8) level = "降低";
      return {
        value: value.toFixed(1),
        unit: "mmol/L",
        level,
        interpretation: "常用参考范围约 8–16 mmol/L,需结合本院检验范围",
        formula: "AG = Na − Cl − HCO3"
      };
    }
  },
  {
    id: "corrected-sodium",
    name: "高血糖校正钠",
    pinyinInitial: "G",
    category: "电解质与酸碱",
    summary: "高血糖时估算真实血钠",
    inputs: [
      { key: "na", label: "实测钠 Na", unit: "mmol/L", type: "number", min: 80, max: 200 },
      { key: "glucose", label: "血糖", unit: "mmol/L", type: "number", min: 1, max: 100 }
    ],
    compute({ na, glucose }) {
      const n = num(na);
      const g = num(glucose);
      if (!n || !g) return { error: "请输入血钠和血糖" };
      const value = n + 0.4 * Math.max(g - 5.6, 0);
      return {
        value: value.toFixed(1),
        unit: "mmol/L",
        formula: "校正 Na = 实测 Na + 0.4 × (血糖mmol/L − 5.6)"
      };
    }
  },
  {
    id: "serum-osm",
    name: "血浆渗透压估算",
    pinyinInitial: "X",
    category: "电解质与酸碱",
    summary: "用钠、血糖、尿素氮估算血浆渗透压",
    inputs: [
      { key: "na", label: "钠 Na", unit: "mmol/L", type: "number", min: 80, max: 200 },
      { key: "glucose", label: "血糖", unit: "mmol/L", type: "number", min: 1, max: 100 },
      { key: "bun", label: "尿素氮 BUN", unit: "mmol/L", type: "number", min: 0, max: 80 }
    ],
    compute({ na, glucose, bun }) {
      const n = num(na);
      const g = num(glucose);
      const b = num(bun);
      if (!n || !g) return { error: "请输入钠、血糖和尿素氮" };
      const value = 2 * n + g + b;
      return {
        value: value.toFixed(0),
        unit: "mOsm/kg",
        interpretation: "估算值,不同实验室与单位换算会有差异",
        formula: "渗透压 = 2 × Na + 血糖 + BUN (均为 mmol/L)"
      };
    }
  },
  {
    id: "corrected-calcium",
    name: "白蛋白校正钙",
    pinyinInitial: "B",
    category: "电解质与酸碱",
    summary: "低白蛋白时校正总钙",
    inputs: [
      { key: "ca", label: "实测总钙", unit: "mmol/L", type: "number", min: 0.5, max: 5 },
      { key: "albumin", label: "白蛋白", unit: "g/L", type: "number", min: 5, max: 80 }
    ],
    compute({ ca, albumin }) {
      const c = num(ca);
      const a = num(albumin);
      if (!c || !a) return { error: "请输入总钙和白蛋白" };
      const value = c + 0.02 * (40 - a);
      return {
        value: value.toFixed(2),
        unit: "mmol/L",
        formula: "校正 Ca = 实测 Ca + 0.02 × (40 − 白蛋白g/L)"
      };
    }
  },
  {
    id: "pf-ratio",
    name: "氧合指数 P/F",
    pinyinInitial: "Y",
    category: "呼吸病学",
    summary: "PaO2/FiO2,评估氧合障碍程度",
    inputs: [
      { key: "pao2", label: "PaO2", unit: "mmHg", type: "number", min: 20, max: 700 },
      { key: "fio2", label: "FiO2", unit: "%", type: "number", min: 21, max: 100 }
    ],
    compute({ pao2, fio2 }) {
      const p = num(pao2);
      const f = num(fio2) / 100;
      if (!p || !f) return { error: "请输入 PaO2 和 FiO2" };
      const value = p / f;
      let level = "氧合尚可";
      if (value <= 100) level = "重度氧合障碍";
      else if (value <= 200) level = "中度氧合障碍";
      else if (value <= 300) level = "轻度氧合障碍";
      return {
        value: value.toFixed(0),
        unit: "mmHg",
        level,
        formula: "P/F = PaO2 / FiO2"
      };
    }
  },
  {
    id: "curb65",
    name: "CURB-65 肺炎严重度",
    pinyinInitial: "C",
    category: "呼吸病学",
    summary: "社区获得性肺炎严重程度和处置参考",
    inputs: [
      yesNo("意识障碍 Confusion(1)", "confusion"),
      yesNo("尿素氮升高 BUN>7 mmol/L(1)", "bun"),
      yesNo("呼吸频率 ≥30 次/分(1)", "rr"),
      yesNo("低血压 SBP<90 或 DBP≤60(1)", "bp"),
      yesNo("年龄 ≥65 岁(1)", "age")
    ],
    compute(v) {
      const total = ["confusion", "bun", "rr", "bp", "age"].reduce((s, k) => s + Number(v[k] || 0), 0);
      let level = "低危";
      if (total >= 3) level = "高危,考虑住院/ICU 评估";
      else if (total === 2) level = "中危,考虑住院";
      return {
        value: total,
        unit: "分",
        level,
        formula: "CURB-65 = C + U + R + B + 年龄≥65"
      };
    }
  },
  {
    id: "wells-pe",
    name: "Wells 肺栓塞评分",
    pinyinInitial: "W",
    category: "呼吸病学",
    summary: "肺栓塞临床预测概率",
    inputs: [
      { key: "dvt", label: "DVT 临床体征(3)", type: "select", options: [{ value: 0, label: "无" }, { value: 3, label: "有" }] },
      { key: "alternative", label: "PE 较其他诊断更可能(3)", type: "select", options: [{ value: 0, label: "否" }, { value: 3, label: "是" }] },
      { key: "hr", label: "心率 >100(1.5)", type: "select", options: [{ value: 0, label: "否" }, { value: 1.5, label: "是" }] },
      { key: "immobilization", label: "制动≥3天或4周内手术(1.5)", type: "select", options: [{ value: 0, label: "否" }, { value: 1.5, label: "是" }] },
      { key: "history", label: "既往 DVT/PE(1.5)", type: "select", options: [{ value: 0, label: "否" }, { value: 1.5, label: "是" }] },
      { key: "hemoptysis", label: "咯血(1)", type: "select", options: [{ value: 0, label: "否" }, { value: 1, label: "是" }] },
      { key: "cancer", label: "活动性肿瘤(1)", type: "select", options: [{ value: 0, label: "否" }, { value: 1, label: "是" }] }
    ],
    compute(v) {
      const total = ["dvt", "alternative", "hr", "immobilization", "history", "hemoptysis", "cancer"].reduce((s, k) => s + Number(v[k] || 0), 0);
      let level = "低概率";
      if (total > 6) level = "高概率";
      else if (total >= 2) level = "中等概率";
      return {
        value: total.toFixed(1),
        unit: "分",
        level,
        formula: "Wells PE: 3/3/1.5/1.5/1.5/1/1 加权求和"
      };
    }
  },
  {
    id: "homa-ir",
    name: "HOMA-IR 胰岛素抵抗",
    pinyinInitial: "H",
    category: "内分泌代谢",
    summary: "空腹血糖和空腹胰岛素估算胰岛素抵抗",
    inputs: [
      { key: "glucose", label: "空腹血糖", unit: "mmol/L", type: "number", min: 1, max: 40 },
      { key: "insulin", label: "空腹胰岛素", unit: "μIU/mL", type: "number", min: 0.1, max: 300 }
    ],
    compute({ glucose, insulin }) {
      const g = num(glucose);
      const i = num(insulin);
      if (!g || !i) return { error: "请输入空腹血糖和胰岛素" };
      const value = (g * i) / 22.5;
      return {
        value: value.toFixed(2),
        unit: "",
        interpretation: "常用于研究/初筛,阈值随人群和实验室差异较大",
        formula: "HOMA-IR = 空腹血糖(mmol/L) × 空腹胰岛素(μIU/mL) / 22.5"
      };
    }
  },
  {
    id: "child-pugh",
    name: "Child-Pugh 肝功能分级",
    pinyinInitial: "C",
    category: "消化与肝病",
    summary: "肝硬化肝功能储备评估",
    inputs: [
      { key: "bilirubin", label: "胆红素", type: "select", options: [{ value: 1, label: "<34 μmol/L" }, { value: 2, label: "34–50 μmol/L" }, { value: 3, label: ">50 μmol/L" }] },
      { key: "albumin", label: "白蛋白", type: "select", options: [{ value: 1, label: ">35 g/L" }, { value: 2, label: "28–35 g/L" }, { value: 3, label: "<28 g/L" }] },
      { key: "inr", label: "INR/PT 延长", type: "select", options: [{ value: 1, label: "INR<1.7 或 PT<4s" }, { value: 2, label: "INR 1.7–2.3 或 PT 4–6s" }, { value: 3, label: "INR>2.3 或 PT>6s" }] },
      { key: "ascites", label: "腹水", type: "select", options: [{ value: 1, label: "无" }, { value: 2, label: "轻中度/可控" }, { value: 3, label: "重度/难控" }] },
      { key: "encephalopathy", label: "肝性脑病", type: "select", options: [{ value: 1, label: "无" }, { value: 2, label: "I–II 级" }, { value: 3, label: "III–IV 级" }] }
    ],
    compute(v) {
      const keys = ["bilirubin", "albumin", "inr", "ascites", "encephalopathy"];
      if (keys.some((k) => !v[k])) return { error: "请选择全部 5 项" };
      const total = keys.reduce((s, k) => s + Number(v[k]), 0);
      let level = "A级";
      if (total >= 10) level = "C级";
      else if (total >= 7) level = "B级";
      return {
        value: total,
        unit: "分",
        level,
        formula: "Child-Pugh = 胆红素 + 白蛋白 + 凝血 + 腹水 + 脑病"
      };
    }
  },
  {
    id: "meld-na",
    name: "MELD-Na 终末期肝病评分",
    pinyinInitial: "M",
    category: "消化与肝病",
    summary: "肝硬化/终末期肝病严重度参考",
    inputs: [
      { key: "bilirubin", label: "胆红素", unit: "μmol/L", type: "number", min: 1, max: 1000 },
      { key: "inr", label: "INR", unit: "", type: "number", min: 0.5, max: 10 },
      { key: "creatinine", label: "肌酐", unit: "μmol/L", type: "number", min: 10, max: 2000 },
      { key: "sodium", label: "钠", unit: "mmol/L", type: "number", min: 100, max: 180 }
    ],
    compute({ bilirubin, inr, creatinine, sodium }) {
      const bili = Math.max(num(bilirubin) / 17.1, 1);
      const cr = Math.min(Math.max(num(creatinine) / 88.4, 1), 4);
      const i = Math.max(num(inr), 1);
      const na = bounded(num(sodium), 125, 137);
      if (!num(bilirubin) || !num(inr) || !num(creatinine) || !num(sodium)) return { error: "请输入胆红素、INR、肌酐和钠" };
      const meld = 3.78 * Math.log(bili) + 11.2 * Math.log(i) + 9.57 * Math.log(cr) + 6.43;
      const meldNa = meld + 1.32 * (137 - na) - 0.033 * meld * (137 - na);
      return {
        value: Math.round(bounded(meldNa, 6, 40)),
        unit: "分",
        interpretation: "简化 MELD-Na,钠按 125–137 截断,结果需结合移植中心标准",
        formula: "MELD-Na = MELD + 1.32×(137−Na) − 0.033×MELD×(137−Na)"
      };
    }
  },
  {
    id: "anc",
    name: "ANC 绝对中性粒细胞计数",
    pinyinInitial: "A",
    category: "血液病学",
    summary: "评估中性粒细胞减少程度",
    inputs: [
      { key: "wbc", label: "白细胞 WBC", unit: "×10^9/L", type: "number", min: 0.1, max: 300 },
      { key: "neut", label: "中性粒细胞比例", unit: "%", type: "number", min: 0, max: 100 },
      { key: "bands", label: "杆状核比例", unit: "%", type: "number", min: 0, max: 100 }
    ],
    compute({ wbc, neut, bands }) {
      const w = num(wbc);
      if (!w && w !== 0) return { error: "请输入 WBC" };
      const value = w * (num(neut) + num(bands)) / 100;
      let level = "正常/未减少";
      if (value < 0.5) level = "重度中性粒细胞减少";
      else if (value < 1) level = "中度中性粒细胞减少";
      else if (value < 1.5) level = "轻度中性粒细胞减少";
      return {
        value: value.toFixed(2),
        unit: "×10^9/L",
        level,
        formula: "ANC = WBC × (中性粒% + 杆状核%) / 100"
      };
    }
  },
  {
    id: "retic-index",
    name: "网织红细胞生成指数 RPI",
    pinyinInitial: "W",
    category: "血液病学",
    summary: "贫血时评价骨髓红系反应",
    inputs: [
      { key: "retic", label: "网织红细胞", unit: "%", type: "number", min: 0, max: 50 },
      { key: "hct", label: "患者 Hct", unit: "%", type: "number", min: 5, max: 70 },
      { key: "maturation", label: "成熟校正因子", type: "select", options: [{ value: 1, label: "1.0 Hct≥40" }, { value: 1.5, label: "1.5 Hct 30–39" }, { value: 2, label: "2.0 Hct 20–29" }, { value: 2.5, label: "2.5 Hct<20" }] }
    ],
    compute({ retic, hct, maturation }) {
      const r = num(retic);
      const h = num(hct);
      const m = num(maturation);
      if (!r || !h || !m) return { error: "请输入网织红细胞、Hct 并选择校正因子" };
      const value = (r * h / 45) / m;
      return {
        value: value.toFixed(2),
        unit: "",
        level: value >= 2 ? "骨髓反应相对充分" : "骨髓反应不足",
        formula: "RPI = 网织红% × Hct/45 / 成熟校正因子"
      };
    }
  },
  {
    id: "maintenance-fluid",
    name: "儿童维持液 Holliday-Segar",
    pinyinInitial: "E",
    category: "儿科学",
    summary: "按体重估算儿童每日维持液量",
    inputs: [
      { key: "weight", label: "体重", unit: "kg", type: "number", min: 1, max: 120 }
    ],
    compute({ weight }) {
      const w = num(weight);
      if (!w) return { error: "请输入体重" };
      let daily = 0;
      if (w <= 10) daily = 100 * w;
      else if (w <= 20) daily = 1000 + 50 * (w - 10);
      else daily = 1500 + 20 * (w - 20);
      return {
        value: daily.toFixed(0),
        unit: "mL/日",
        interpretation: `约 ${(daily / 24).toFixed(0)} mL/小时`,
        formula: "前10kg 100mL/kg,第二个10kg 50mL/kg,其后20mL/kg"
      };
    }
  },
  {
    id: "pediatric-dose",
    name: "儿童按体重给药量",
    pinyinInitial: "E",
    category: "儿科学",
    summary: "按 mg/kg/次 估算单次药量",
    inputs: [
      { key: "weight", label: "体重", unit: "kg", type: "number", min: 1, max: 120 },
      { key: "dose", label: "剂量", unit: "mg/kg/次", type: "number", min: 0.01, max: 1000 }
    ],
    compute({ weight, dose }) {
      const w = num(weight);
      const d = num(dose);
      if (!w || !d) return { error: "请输入体重和 mg/kg 剂量" };
      return {
        value: (w * d).toFixed(1),
        unit: "mg/次",
        formula: "单次剂量 = 体重(kg) × mg/kg/次"
      };
    }
  },
  {
    id: "bishop",
    name: "Bishop 宫颈成熟度评分",
    pinyinInitial: "B",
    category: "妇产科学",
    summary: "引产前评估宫颈成熟度",
    inputs: [
      { key: "dilation", label: "宫口扩张", type: "select", options: [{ value: 0, label: "0 cm" }, { value: 1, label: "1–2 cm" }, { value: 2, label: "3–4 cm" }, { value: 3, label: "≥5 cm" }] },
      { key: "effacement", label: "宫颈消退", type: "select", options: [{ value: 0, label: "0–30%" }, { value: 1, label: "40–50%" }, { value: 2, label: "60–70%" }, { value: 3, label: "≥80%" }] },
      { key: "station", label: "先露高低", type: "select", options: [{ value: 0, label: "-3" }, { value: 1, label: "-2" }, { value: 2, label: "-1/0" }, { value: 3, label: "+1/+2" }] },
      { key: "consistency", label: "宫颈质地", type: "select", options: [{ value: 0, label: "硬" }, { value: 1, label: "中" }, { value: 2, label: "软" }] },
      { key: "position", label: "宫颈位置", type: "select", options: [{ value: 0, label: "后位" }, { value: 1, label: "中位" }, { value: 2, label: "前位" }] }
    ],
    compute(v) {
      const keys = ["dilation", "effacement", "station", "consistency", "position"];
      if (keys.some((k) => v[k] === undefined || v[k] === "")) return { error: "请选择全部 5 项" };
      const total = keys.reduce((s, k) => s + Number(v[k]), 0);
      return {
        value: total,
        unit: "分",
        level: total >= 6 ? "宫颈较成熟" : "宫颈未成熟",
        formula: "Bishop = 扩张 + 消退 + 先露 + 质地 + 位置"
      };
    }
  },
  {
    id: "parkland",
    name: "Parkland 烧伤补液",
    pinyinInitial: "P",
    category: "外科与烧伤",
    summary: "成人烧伤后 24 小时初始补液估算",
    inputs: [
      { key: "weight", label: "体重", unit: "kg", type: "number", min: 2, max: 300 },
      { key: "tbsa", label: "烧伤面积 TBSA", unit: "%", type: "number", min: 1, max: 100 }
    ],
    compute({ weight, tbsa }) {
      const w = num(weight);
      const t = num(tbsa);
      if (!w || !t) return { error: "请输入体重和烧伤面积" };
      const total = 4 * w * t;
      return {
        value: total.toFixed(0),
        unit: "mL/24h",
        interpretation: `前 8 小时约 ${Math.round(total / 2)} mL,后 16 小时约 ${Math.round(total / 2)} mL`,
        formula: "Parkland = 4 mL × 体重kg × TBSA%"
      };
    }
  },
  {
    id: "local-anesthetic",
    name: "局麻药最大剂量",
    pinyinInitial: "J",
    category: "麻醉与疼痛",
    summary: "按体重估算局麻药最大安全剂量",
    inputs: [
      { key: "weight", label: "体重", unit: "kg", type: "number", min: 2, max: 300 },
      { key: "drug", label: "药物", type: "select", options: [{ value: 3, label: "利多卡因 3 mg/kg" }, { value: 7, label: "利多卡因+肾上腺素 7 mg/kg" }, { value: 2, label: "布比卡因 2 mg/kg" }, { value: 3, label: "罗哌卡因 3 mg/kg" }] }
    ],
    compute({ weight, drug }) {
      const w = num(weight);
      const d = num(drug);
      if (!w || !d) return { error: "请输入体重并选择药物" };
      return {
        value: (w * d).toFixed(0),
        unit: "mg",
        interpretation: "仅作估算,需结合浓度、给药部位、合并用药和患者风险",
        formula: "最大剂量 = 体重(kg) × 药物 mg/kg"
      };
    }
  },
  {
    id: "infusion-rate",
    name: "输液滴速换算",
    pinyinInitial: "S",
    category: "护理与给药",
    summary: "根据总量、时间、滴系数估算每分钟滴数",
    inputs: [
      { key: "volume", label: "液体总量", unit: "mL", type: "number", min: 1, max: 10000 },
      { key: "hours", label: "输注时间", unit: "小时", type: "number", min: 0.1, max: 240 },
      { key: "drop", label: "滴系数", unit: "滴/mL", type: "number", min: 1, max: 100 }
    ],
    compute({ volume, hours, drop }) {
      const v = num(volume);
      const h = num(hours);
      const d = num(drop);
      if (!v || !h || !d) return { error: "请输入液体量、时间和滴系数" };
      const gtt = (v * d) / (h * 60);
      return {
        value: gtt.toFixed(0),
        unit: "滴/分",
        interpretation: `约 ${(v / h).toFixed(1)} mL/小时`,
        formula: "滴速 = 总量(mL) × 滴系数 / 时间(min)"
      };
    }
  }
];

const EXTRA_FORMULAS = [
  {
    id: "ibw-devine",
    name: "理想体重 IBW(Devine)",
    pinyinInitial: "L",
    category: "通用公式",
    summary: "按身高和性别估算理想体重",
    inputs: [
      { key: "height", label: "身高", unit: "cm", type: "number", min: 100, max: 230 },
      { key: "sex", label: "性别", type: "select", options: [{ value: "male", label: "男" }, { value: "female", label: "女" }] }
    ],
    compute({ height, sex }) {
      const h = num(height);
      if (!h || !sex) return { error: "请输入身高和性别" };
      const inchOver5ft = Math.max(h / 2.54 - 60, 0);
      const base = sex === "male" ? 50 : 45.5;
      const value = base + 2.3 * inchOver5ft;
      return { value: value.toFixed(1), unit: "kg", formula: "男:50+2.3×超过5英尺英寸数;女:45.5+2.3×超过5英尺英寸数" };
    }
  },
  {
    id: "adjusted-body-weight",
    name: "校正体重 ABW",
    pinyinInitial: "J",
    category: "通用公式",
    summary: "肥胖患者给药时常用校正体重",
    inputs: [
      { key: "actual", label: "实际体重", unit: "kg", type: "number", min: 2, max: 400 },
      { key: "ideal", label: "理想体重", unit: "kg", type: "number", min: 2, max: 250 }
    ],
    compute({ actual, ideal }) {
      const a = num(actual);
      const i = num(ideal);
      if (!a || !i) return { error: "请输入实际体重和理想体重" };
      const value = i + 0.4 * (a - i);
      return { value: value.toFixed(1), unit: "kg", formula: "ABW = IBW + 0.4 × (实际体重 − IBW)" };
    }
  },
  {
    id: "bmi-child-pct",
    name: "儿童 BMI",
    pinyinInitial: "E",
    category: "儿科学",
    summary: "计算儿童 BMI,百分位需结合生长曲线",
    inputs: [
      { key: "height", label: "身高", unit: "cm", type: "number", min: 30, max: 220 },
      { key: "weight", label: "体重", unit: "kg", type: "number", min: 1, max: 200 }
    ],
    compute({ height, weight }) {
      const h = num(height) / 100;
      const w = num(weight);
      if (!h || !w) return { error: "请输入身高和体重" };
      return { value: (w / (h * h)).toFixed(1), unit: "kg/m²", interpretation: "儿童需按年龄、性别查 BMI 百分位曲线", formula: "BMI = 体重kg / 身高m²" };
    }
  },
  {
    id: "heart-rate-corrected-qt",
    name: "QTc 校正 QT(Bazett)",
    pinyinInitial: "Q",
    category: "心血管病学",
    summary: "按心率校正 QT 间期",
    inputs: [
      { key: "qt", label: "QT 间期", unit: "ms", type: "number", min: 100, max: 900 },
      { key: "hr", label: "心率", unit: "次/分", type: "number", min: 20, max: 250 }
    ],
    compute({ qt, hr }) {
      const q = num(qt);
      const h = num(hr);
      if (!q || !h) return { error: "请输入 QT 和心率" };
      const rr = 60 / h;
      const value = q / Math.sqrt(rr);
      return { value: value.toFixed(0), unit: "ms", level: value >= 500 ? "明显延长" : value >= 450 ? "延长或临界" : "未见明显延长", formula: "QTc = QT / √RR(Bazett)" };
    }
  },
  {
    id: "ldl-friedewald",
    name: "LDL-C Friedewald 公式",
    pinyinInitial: "L",
    category: "心血管病学",
    summary: "由总胆固醇、HDL、甘油三酯估算 LDL-C",
    inputs: [
      { key: "tc", label: "总胆固醇 TC", unit: "mmol/L", type: "number", min: 0.5, max: 30 },
      { key: "hdl", label: "HDL-C", unit: "mmol/L", type: "number", min: 0.1, max: 10 },
      { key: "tg", label: "甘油三酯 TG", unit: "mmol/L", type: "number", min: 0, max: 30 }
    ],
    compute({ tc, hdl, tg }) {
      const t = num(tc);
      const h = num(hdl);
      const g = num(tg);
      if (!t || !h) return { error: "请输入 TC、HDL-C 和 TG" };
      const value = t - h - g / 2.2;
      return { value: value.toFixed(2), unit: "mmol/L", interpretation: "TG 明显升高时不适用", formula: "LDL-C = TC − HDL-C − TG/2.2" };
    }
  },
  {
    id: "shock-index",
    name: "休克指数 SI",
    pinyinInitial: "X",
    category: "急重症医学",
    summary: "心率/收缩压,快速评估循环风险",
    inputs: [
      { key: "hr", label: "心率", unit: "次/分", type: "number", min: 20, max: 250 },
      { key: "sbp", label: "收缩压", unit: "mmHg", type: "number", min: 30, max: 300 }
    ],
    compute({ hr, sbp }) {
      const h = num(hr);
      const s = num(sbp);
      if (!h || !s) return { error: "请输入心率和收缩压" };
      const value = h / s;
      return { value: value.toFixed(2), unit: "", level: value >= 1 ? "升高,提示休克风险" : "未明显升高", formula: "SI = HR / SBP" };
    }
  },
  {
    id: "apache-oxygen-aa",
    name: "A-a 氧梯度",
    pinyinInitial: "A",
    category: "呼吸病学",
    summary: "估算肺泡-动脉氧分压差",
    inputs: [
      { key: "fio2", label: "FiO2", unit: "%", type: "number", min: 21, max: 100 },
      { key: "paco2", label: "PaCO2", unit: "mmHg", type: "number", min: 10, max: 120 },
      { key: "pao2", label: "PaO2", unit: "mmHg", type: "number", min: 20, max: 700 }
    ],
    compute({ fio2, paco2, pao2 }) {
      const f = num(fio2) / 100;
      const c = num(paco2);
      const p = num(pao2);
      if (!f || !c || !p) return { error: "请输入 FiO2、PaCO2、PaO2" };
      const pao = f * (760 - 47) - c / 0.8;
      const value = pao - p;
      return { value: value.toFixed(0), unit: "mmHg", formula: "A-a = FiO2×(760−47) − PaCO2/0.8 − PaO2" };
    }
  },
  {
    id: "bode-index",
    name: "BODE COPD 指数",
    pinyinInitial: "B",
    category: "呼吸病学",
    summary: "COPD 预后风险评分",
    inputs: [
      { key: "bmi", label: "BMI <21", type: "select", options: [{ value: 0, label: "否" }, { value: 1, label: "是" }] },
      { key: "fev1", label: "FEV1%预计值", type: "select", options: [{ value: 0, label: "≥65%" }, { value: 1, label: "50–64%" }, { value: 2, label: "36–49%" }, { value: 3, label: "≤35%" }] },
      { key: "dyspnea", label: "mMRC 呼吸困难", type: "select", options: [{ value: 0, label: "0–1级" }, { value: 1, label: "2级" }, { value: 2, label: "3级" }, { value: 3, label: "4级" }] },
      { key: "walk", label: "6分钟步行距离", type: "select", options: [{ value: 0, label: "≥350m" }, { value: 1, label: "250–349m" }, { value: 2, label: "150–249m" }, { value: 3, label: "≤149m" }] }
    ],
    compute(v) {
      const total = ["bmi", "fev1", "dyspnea", "walk"].reduce((s, k) => s + Number(v[k] || 0), 0);
      return { value: total, unit: "分", level: total >= 7 ? "高风险" : total >= 5 ? "中高风险" : "较低风险", formula: "BODE = BMI + 气流受限 + 呼吸困难 + 运动能力" };
    }
  },
  {
    id: "fe-na",
    name: "钠排泄分数 FENa",
    pinyinInitial: "N",
    category: "肾脏病学",
    summary: "少尿/AKI 时辅助鉴别肾前性与肾性",
    inputs: [
      { key: "una", label: "尿钠", unit: "mmol/L", type: "number", min: 0, max: 300 },
      { key: "pna", label: "血钠", unit: "mmol/L", type: "number", min: 80, max: 200 },
      { key: "ucr", label: "尿肌酐", unit: "μmol/L", type: "number", min: 1, max: 100000 },
      { key: "pcr", label: "血肌酐", unit: "μmol/L", type: "number", min: 1, max: 3000 }
    ],
    compute({ una, pna, ucr, pcr }) {
      const value = (num(una) * num(pcr) * 100) / (num(pna) * num(ucr));
      if (!value) return { error: "请输入尿钠、血钠、尿肌酐、血肌酐" };
      return { value: value.toFixed(2), unit: "%", level: value < 1 ? "偏向肾前性" : "偏向肾实质性/其他", formula: "FENa = 尿钠×血肌酐 / (血钠×尿肌酐) ×100%" };
    }
  },
  {
    id: "fe-urea",
    name: "尿素排泄分数 FEUrea",
    pinyinInitial: "N",
    category: "肾脏病学",
    summary: "使用利尿剂时辅助评估 AKI 类型",
    inputs: [
      { key: "uurea", label: "尿尿素", unit: "mmol/L", type: "number", min: 0, max: 1000 },
      { key: "purea", label: "血尿素", unit: "mmol/L", type: "number", min: 0.1, max: 100 },
      { key: "ucr", label: "尿肌酐", unit: "μmol/L", type: "number", min: 1, max: 100000 },
      { key: "pcr", label: "血肌酐", unit: "μmol/L", type: "number", min: 1, max: 3000 }
    ],
    compute({ uurea, purea, ucr, pcr }) {
      const value = (num(uurea) * num(pcr) * 100) / (num(purea) * num(ucr));
      if (!value) return { error: "请输入尿/血尿素和尿/血肌酐" };
      return { value: value.toFixed(1), unit: "%", level: value < 35 ? "偏向肾前性" : "偏向肾实质性/其他", formula: "FEUrea = 尿尿素×血肌酐 / (血尿素×尿肌酐) ×100%" };
    }
  },
  {
    id: "urine-protein-creatinine",
    name: "尿蛋白/肌酐比 UPCR",
    pinyinInitial: "N",
    category: "肾脏病学",
    summary: "估算蛋白尿程度",
    inputs: [
      { key: "protein", label: "尿蛋白", unit: "mg/dL", type: "number", min: 0, max: 5000 },
      { key: "creatinine", label: "尿肌酐", unit: "mg/dL", type: "number", min: 1, max: 5000 }
    ],
    compute({ protein, creatinine }) {
      const value = num(protein) / num(creatinine);
      if (!value && value !== 0) return { error: "请输入尿蛋白和尿肌酐" };
      return { value: value.toFixed(2), unit: "mg/mg", formula: "UPCR = 尿蛋白 / 尿肌酐" };
    }
  },
  {
    id: "albumin-creatinine-ratio",
    name: "尿白蛋白/肌酐比 UACR",
    pinyinInitial: "N",
    category: "肾脏病学",
    summary: "CKD/糖尿病肾病白蛋白尿分层",
    inputs: [
      { key: "albumin", label: "尿白蛋白", unit: "mg/L", type: "number", min: 0, max: 10000 },
      { key: "creatinine", label: "尿肌酐", unit: "mmol/L", type: "number", min: 0.1, max: 100 }
    ],
    compute({ albumin, creatinine }) {
      const value = num(albumin) / num(creatinine);
      if (!value && value !== 0) return { error: "请输入尿白蛋白和尿肌酐" };
      let level = "A1 正常或轻度增加";
      if (value >= 30) level = "A3 重度增加";
      else if (value >= 3) level = "A2 中度增加";
      return { value: value.toFixed(1), unit: "mg/mmol", level, formula: "UACR = 尿白蛋白(mg/L) / 尿肌酐(mmol/L)" };
    }
  },
  {
    id: "hhs-effective-osm",
    name: "有效血浆渗透压",
    pinyinInitial: "Y",
    category: "内分泌代谢",
    summary: "高渗高血糖状态常用有效渗透压",
    inputs: [
      { key: "na", label: "钠 Na", unit: "mmol/L", type: "number", min: 80, max: 200 },
      { key: "glucose", label: "血糖", unit: "mmol/L", type: "number", min: 1, max: 100 }
    ],
    compute({ na, glucose }) {
      const n = num(na);
      const g = num(glucose);
      if (!n || !g) return { error: "请输入血钠和血糖" };
      const value = 2 * n + g;
      return { value: value.toFixed(0), unit: "mOsm/kg", level: value >= 320 ? "明显升高" : "未达典型 HHS 高渗阈值", formula: "有效渗透压 = 2×Na + 血糖" };
    }
  },
  {
    id: "free-water-deficit",
    name: "自由水缺乏量",
    pinyinInitial: "Z",
    category: "电解质与酸碱",
    summary: "高钠血症时估算补水缺口",
    inputs: [
      { key: "weight", label: "体重", unit: "kg", type: "number", min: 2, max: 300 },
      { key: "na", label: "血钠", unit: "mmol/L", type: "number", min: 120, max: 220 },
      { key: "factor", label: "体水比例", type: "select", options: [{ value: 0.6, label: "成年男性 0.6" }, { value: 0.5, label: "成年女性/老年男性 0.5" }, { value: 0.45, label: "老年女性 0.45" }] }
    ],
    compute({ weight, na, factor }) {
      const w = num(weight);
      const n = num(na);
      const f = num(factor);
      if (!w || !n || !f) return { error: "请输入体重、血钠并选择体水比例" };
      const value = f * w * (n / 140 - 1);
      return { value: Math.max(value, 0).toFixed(1), unit: "L", formula: "缺水量 = TBW × (Na/140 − 1)" };
    }
  },
  {
    id: "winters-formula",
    name: "Winter 公式",
    pinyinInitial: "W",
    category: "电解质与酸碱",
    summary: "代谢性酸中毒时估算代偿 PaCO2",
    inputs: [
      { key: "hco3", label: "HCO3", unit: "mmol/L", type: "number", min: 1, max: 45 }
    ],
    compute({ hco3 }) {
      const h = num(hco3);
      if (!h) return { error: "请输入 HCO3" };
      const expected = 1.5 * h + 8;
      return { value: `${(expected - 2).toFixed(0)}–${(expected + 2).toFixed(0)}`, unit: "mmHg", formula: "预期 PaCO2 = 1.5 × HCO3 + 8 ± 2" };
    }
  },
  {
    id: "corrected-phenytoin",
    name: "苯妥英校正浓度",
    pinyinInitial: "B",
    category: "神经病学",
    summary: "低白蛋白时校正总苯妥英浓度",
    inputs: [
      { key: "level", label: "实测苯妥英", unit: "μg/mL", type: "number", min: 0, max: 100 },
      { key: "albumin", label: "白蛋白", unit: "g/L", type: "number", min: 5, max: 60 }
    ],
    compute({ level, albumin }) {
      const l = num(level);
      const a = num(albumin) / 10;
      if (!l || !a) return { error: "请输入浓度和白蛋白" };
      const value = l / (0.2 * a + 0.1);
      return { value: value.toFixed(1), unit: "μg/mL", formula: "校正浓度 = 实测浓度 / (0.2×Alb(g/dL)+0.1)" };
    }
  },
  {
    id: "nihss-simple",
    name: "NIHSS 简表合计",
    pinyinInitial: "N",
    category: "神经病学",
    summary: "卒中神经功能缺损评分合计工具",
    inputs: [
      { key: "consciousness", label: "意识水平相关", unit: "分", type: "number", min: 0, max: 7 },
      { key: "gazeVisual", label: "凝视/视野", unit: "分", type: "number", min: 0, max: 5 },
      { key: "motor", label: "运动", unit: "分", type: "number", min: 0, max: 16 },
      { key: "ataxiaSensory", label: "共济/感觉", unit: "分", type: "number", min: 0, max: 6 },
      { key: "language", label: "语言/构音/忽视", unit: "分", type: "number", min: 0, max: 8 }
    ],
    compute(v) {
      const total = ["consciousness", "gazeVisual", "motor", "ataxiaSensory", "language"].reduce((s, k) => s + num(v[k]), 0);
      return { value: total, unit: "分", level: total >= 15 ? "中重度/重度" : total >= 5 ? "中度" : "轻度", formula: "NIHSS 总分 = 各项目分值合计" };
    }
  },
  {
    id: "has-bled",
    name: "HAS-BLED 出血风险",
    pinyinInitial: "H",
    category: "心血管病学",
    summary: "房颤抗凝出血风险评估",
    inputs: [
      yesNo("高血压(1)", "htn"),
      yesNo("肾功能异常(1)", "renal"),
      yesNo("肝功能异常(1)", "liver"),
      yesNo("卒中史(1)", "stroke"),
      yesNo("出血史/倾向(1)", "bleed"),
      yesNo("INR 不稳定(1)", "inr"),
      yesNo("年龄 >65(1)", "age"),
      yesNo("药物增加出血(1)", "drug"),
      yesNo("饮酒(1)", "alcohol")
    ],
    compute(v) {
      const total = ["htn", "renal", "liver", "stroke", "bleed", "inr", "age", "drug", "alcohol"].reduce((s, k) => s + Number(v[k] || 0), 0);
      return { value: total, unit: "分", level: total >= 3 ? "高出血风险,需纠正可逆因素并密切随访" : "非高危", formula: "HAS-BLED 各项 1 分,最高 9 分" };
    }
  },
  {
    id: "grace-simple",
    name: "GRACE 简化风险合计",
    pinyinInitial: "G",
    category: "心血管病学",
    summary: "ACS 风险因素快速合计提示",
    inputs: [
      { key: "age", label: "年龄风险", unit: "分", type: "number", min: 0, max: 100 },
      { key: "hr", label: "心率风险", unit: "分", type: "number", min: 0, max: 50 },
      { key: "sbp", label: "血压风险", unit: "分", type: "number", min: 0, max: 60 },
      { key: "scr", label: "肌酐风险", unit: "分", type: "number", min: 0, max: 40 },
      { key: "other", label: "Killip/ST/酶/骤停等", unit: "分", type: "number", min: 0, max: 120 }
    ],
    compute(v) {
      const total = ["age", "hr", "sbp", "scr", "other"].reduce((s, k) => s + num(v[k]), 0);
      return { value: total, unit: "分", level: total >= 140 ? "高危" : total >= 109 ? "中危" : "低危", interpretation: "简化合计入口,具体分值需按 GRACE 表录入", formula: "GRACE 总分 = 各风险项分值合计" };
    }
  },
  {
    id: "fib4",
    name: "FIB-4 肝纤维化指数",
    pinyinInitial: "F",
    category: "消化与肝病",
    summary: "无创评估肝纤维化风险",
    inputs: [
      { key: "age", label: "年龄", unit: "岁", type: "number", min: 1, max: 120 },
      { key: "ast", label: "AST", unit: "U/L", type: "number", min: 1, max: 5000 },
      { key: "alt", label: "ALT", unit: "U/L", type: "number", min: 1, max: 5000 },
      { key: "plt", label: "血小板", unit: "×10^9/L", type: "number", min: 1, max: 2000 }
    ],
    compute({ age, ast, alt, plt }) {
      const value = (num(age) * num(ast)) / (num(plt) * Math.sqrt(num(alt)));
      if (!value) return { error: "请输入年龄、AST、ALT、血小板" };
      return { value: value.toFixed(2), unit: "", level: value > 3.25 ? "高级别纤维化风险高" : value < 1.45 ? "高级别纤维化风险低" : "中间区间", formula: "FIB-4 = 年龄×AST / (PLT×√ALT)" };
    }
  },
  {
    id: "apri",
    name: "APRI 指数",
    pinyinInitial: "A",
    category: "消化与肝病",
    summary: "AST/血小板比值评估肝纤维化",
    inputs: [
      { key: "ast", label: "AST", unit: "U/L", type: "number", min: 1, max: 5000 },
      { key: "uln", label: "AST 正常上限", unit: "U/L", type: "number", min: 1, max: 200 },
      { key: "plt", label: "血小板", unit: "×10^9/L", type: "number", min: 1, max: 2000 }
    ],
    compute({ ast, uln, plt }) {
      const value = (num(ast) / num(uln)) * 100 / num(plt);
      if (!value) return { error: "请输入 AST、正常上限和血小板" };
      return { value: value.toFixed(2), unit: "", formula: "APRI = (AST/ULN) × 100 / PLT" };
    }
  },
  {
    id: "ranson",
    name: "Ranson 急性胰腺炎评分",
    pinyinInitial: "R",
    category: "消化与肝病",
    summary: "急性胰腺炎严重程度评估",
    inputs: [
      yesNo("年龄>55岁", "age"),
      yesNo("WBC>16×10^9/L", "wbc"),
      yesNo("血糖>11.1 mmol/L", "glucose"),
      yesNo("LDH>350 U/L", "ldh"),
      yesNo("AST>250 U/L", "ast"),
      yesNo("Hct下降>10%", "hct"),
      yesNo("BUN升高>1.8 mmol/L", "bun"),
      yesNo("血钙<2 mmol/L", "ca"),
      yesNo("PaO2<60 mmHg", "pao2"),
      yesNo("碱缺失>4", "base"),
      yesNo("液体丢失>6L", "fluid")
    ],
    compute(v) {
      const keys = ["age", "wbc", "glucose", "ldh", "ast", "hct", "bun", "ca", "pao2", "base", "fluid"];
      const total = keys.reduce((s, k) => s + Number(v[k] || 0), 0);
      return { value: total, unit: "分", level: total >= 3 ? "重症风险升高" : "风险较低", formula: "Ranson = 入院5项 + 48小时6项" };
    }
  },
  {
    id: "bisap",
    name: "BISAP 急性胰腺炎评分",
    pinyinInitial: "B",
    category: "消化与肝病",
    summary: "急性胰腺炎早期严重度评估",
    inputs: [
      yesNo("BUN>25 mg/dL 或升高", "bun"),
      yesNo("意识障碍", "mental"),
      yesNo("SIRS", "sirs"),
      yesNo("年龄>60", "age"),
      yesNo("胸腔积液", "pleural")
    ],
    compute(v) {
      const total = ["bun", "mental", "sirs", "age", "pleural"].reduce((s, k) => s + Number(v[k] || 0), 0);
      return { value: total, unit: "分", level: total >= 3 ? "重症/死亡风险升高" : "风险较低", formula: "BISAP = BUN + 意识 + SIRS + 年龄 + 胸水" };
    }
  },
  {
    id: "maddrey-df",
    name: "Maddrey 酒精性肝炎判别函数",
    pinyinInitial: "M",
    category: "消化与肝病",
    summary: "重症酒精性肝炎风险评估",
    inputs: [
      { key: "pt", label: "患者 PT", unit: "秒", type: "number", min: 1, max: 200 },
      { key: "control", label: "对照 PT", unit: "秒", type: "number", min: 1, max: 100 },
      { key: "bili", label: "胆红素", unit: "μmol/L", type: "number", min: 1, max: 1000 }
    ],
    compute({ pt, control, bili }) {
      const value = 4.6 * (num(pt) - num(control)) + num(bili) / 17.1;
      if (!num(pt) || !num(control) || !num(bili)) return { error: "请输入 PT、对照 PT 和胆红素" };
      return { value: value.toFixed(1), unit: "", level: value >= 32 ? "重症风险高" : "未达重症阈值", formula: "MDF = 4.6×(PT−对照PT)+胆红素mg/dL" };
    }
  },
  {
    id: "transferrin-saturation",
    name: "转铁蛋白饱和度 TSAT",
    pinyinInitial: "Z",
    category: "血液病学",
    summary: "铁代谢评估",
    inputs: [
      { key: "iron", label: "血清铁", unit: "μmol/L", type: "number", min: 0, max: 200 },
      { key: "tibc", label: "总铁结合力 TIBC", unit: "μmol/L", type: "number", min: 1, max: 300 }
    ],
    compute({ iron, tibc }) {
      const value = num(iron) / num(tibc) * 100;
      if (!value && value !== 0) return { error: "请输入血清铁和 TIBC" };
      return { value: value.toFixed(1), unit: "%", formula: "TSAT = 血清铁 / TIBC × 100%" };
    }
  },
  {
    id: "mentzer-index",
    name: "Mentzer 指数",
    pinyinInitial: "M",
    category: "血液病学",
    summary: "小细胞贫血中辅助区分缺铁与地贫",
    inputs: [
      { key: "mcv", label: "MCV", unit: "fL", type: "number", min: 30, max: 130 },
      { key: "rbc", label: "RBC", unit: "×10^12/L", type: "number", min: 0.5, max: 10 }
    ],
    compute({ mcv, rbc }) {
      const value = num(mcv) / num(rbc);
      if (!value) return { error: "请输入 MCV 和 RBC" };
      return { value: value.toFixed(1), unit: "", level: value > 13 ? "偏向缺铁性贫血" : "偏向地中海贫血携带", formula: "Mentzer = MCV / RBC" };
    }
  },
  {
    id: "corrected-retic",
    name: "校正网织红细胞百分比",
    pinyinInitial: "J",
    category: "血液病学",
    summary: "贫血时校正网织红细胞比例",
    inputs: [
      { key: "retic", label: "网织红细胞", unit: "%", type: "number", min: 0, max: 50 },
      { key: "hct", label: "患者 Hct", unit: "%", type: "number", min: 5, max: 70 }
    ],
    compute({ retic, hct }) {
      const value = num(retic) * num(hct) / 45;
      if (!value && value !== 0) return { error: "请输入网织红细胞和 Hct" };
      return { value: value.toFixed(2), unit: "%", formula: "校正网织红% = 网织红% × 患者Hct / 45" };
    }
  },
  {
    id: "caprini",
    name: "Caprini VTE 风险评分",
    pinyinInitial: "C",
    category: "外科与烧伤",
    summary: "外科患者 VTE 风险分层",
    inputs: [
      { key: "one", label: "1分项合计", unit: "分", type: "number", min: 0, max: 20 },
      { key: "two", label: "2分项合计", unit: "分", type: "number", min: 0, max: 20 },
      { key: "three", label: "3分项合计", unit: "分", type: "number", min: 0, max: 30 },
      { key: "five", label: "5分项合计", unit: "分", type: "number", min: 0, max: 50 }
    ],
    compute(v) {
      const total = num(v.one) + num(v.two) + num(v.three) + num(v.five);
      let level = "低危";
      if (total >= 5) level = "高危";
      else if (total >= 3) level = "中危";
      return { value: total, unit: "分", level, interpretation: "请按 Caprini 量表各项目先汇总后录入", formula: "Caprini 总分 = 各风险项目分值合计" };
    }
  },
  {
    id: "padua",
    name: "Padua 内科 VTE 风险评分",
    pinyinInitial: "P",
    category: "血栓与抗凝",
    summary: "住院内科患者 VTE 风险评估",
    inputs: [
      { key: "cancer", label: "活动性肿瘤(3)", type: "select", options: [{ value: 0, label: "无" }, { value: 3, label: "有" }] },
      { key: "vte", label: "既往 VTE(3)", type: "select", options: [{ value: 0, label: "无" }, { value: 3, label: "有" }] },
      { key: "reduced", label: "活动受限(3)", type: "select", options: [{ value: 0, label: "无" }, { value: 3, label: "有" }] },
      { key: "thrombophilia", label: "易栓症(3)", type: "select", options: [{ value: 0, label: "无" }, { value: 3, label: "有" }] },
      { key: "trauma", label: "近期创伤/手术(2)", type: "select", options: [{ value: 0, label: "无" }, { value: 2, label: "有" }] },
      yesNo("年龄≥70(1)", "age"),
      yesNo("心/呼吸衰竭(1)", "failure"),
      yesNo("急性感染/风湿病(1)", "infection"),
      yesNo("肥胖 BMI≥30(1)", "obesity"),
      yesNo("激素治疗(1)", "hormone")
    ],
    compute(v) {
      const keys = ["cancer", "vte", "reduced", "thrombophilia", "trauma", "age", "failure", "infection", "obesity", "hormone"];
      const total = keys.reduce((s, k) => s + Number(v[k] || 0), 0);
      return { value: total, unit: "分", level: total >= 4 ? "VTE 高危" : "低危", formula: "Padua 各项加权合计,≥4 高危" };
    }
  },
  {
    id: "improve-bleeding",
    name: "IMPROVE 出血风险",
    pinyinInitial: "I",
    category: "血栓与抗凝",
    summary: "住院内科患者抗凝出血风险评估",
    inputs: [
      { key: "ulcer", label: "活动性胃十二指肠溃疡(4.5)", type: "select", options: [{ value: 0, label: "无" }, { value: 4.5, label: "有" }] },
      { key: "bleeding", label: "入院前3月出血(4)", type: "select", options: [{ value: 0, label: "无" }, { value: 4, label: "有" }] },
      { key: "plt", label: "血小板<50(4)", type: "select", options: [{ value: 0, label: "否" }, { value: 4, label: "是" }] },
      { key: "age", label: "年龄", type: "select", options: [{ value: 0, label: "<40" }, { value: 1.5, label: "40–84" }, { value: 3.5, label: "≥85" }] },
      { key: "liver", label: "肝衰竭(2.5)", type: "select", options: [{ value: 0, label: "无" }, { value: 2.5, label: "有" }] },
      { key: "renal", label: "肾功能不全(1–2.5)", type: "select", options: [{ value: 0, label: "无" }, { value: 1, label: "中度" }, { value: 2.5, label: "重度" }] },
      { key: "icu", label: "ICU/CCU(2.5)", type: "select", options: [{ value: 0, label: "否" }, { value: 2.5, label: "是" }] },
      { key: "cvc", label: "中心静脉导管(2)", type: "select", options: [{ value: 0, label: "无" }, { value: 2, label: "有" }] },
      { key: "rheumatic", label: "风湿病(2)", type: "select", options: [{ value: 0, label: "无" }, { value: 2, label: "有" }] },
      { key: "cancer", label: "肿瘤(2)", type: "select", options: [{ value: 0, label: "无" }, { value: 2, label: "有" }] },
      { key: "male", label: "男性(1)", type: "select", options: [{ value: 0, label: "女" }, { value: 1, label: "男" }] }
    ],
    compute(v) {
      const keys = ["ulcer", "bleeding", "plt", "age", "liver", "renal", "icu", "cvc", "rheumatic", "cancer", "male"];
      const total = keys.reduce((s, k) => s + Number(v[k] || 0), 0);
      return { value: total.toFixed(1), unit: "分", level: total >= 7 ? "出血高危" : "非高危", formula: "IMPROVE 出血风险加权合计,≥7 高危" };
    }
  },
  {
    id: "opiate-mme",
    name: "阿片等效吗啡剂量 MME",
    pinyinInitial: "A",
    category: "麻醉与疼痛",
    summary: "估算每日口服吗啡毫克当量",
    inputs: [
      { key: "dose", label: "每日总剂量", unit: "mg/日", type: "number", min: 0, max: 10000 },
      { key: "factor", label: "转换系数", type: "select", options: [{ value: 1, label: "口服吗啡 1" }, { value: 1.5, label: "羟考酮 1.5" }, { value: 4, label: "氢吗啡酮 4" }, { value: 0.1, label: "可待因 0.1" }, { value: 0.1, label: "曲马多 0.1" }] }
    ],
    compute({ dose, factor }) {
      const d = num(dose);
      const f = num(factor);
      if (!d || !f) return { error: "请输入剂量并选择药物" };
      const value = d * f;
      return { value: value.toFixed(0), unit: "MME/日", interpretation: "不同指南换算系数有差异,仅用于粗略估算", formula: "MME = 每日剂量 × 转换系数" };
    }
  },
  {
    id: "apgar",
    name: "Apgar 新生儿评分",
    pinyinInitial: "A",
    category: "儿科学",
    summary: "新生儿出生后快速状况评分",
    inputs: [
      { key: "appearance", label: "肤色", type: "select", options: [{ value: 0, label: "青紫/苍白" }, { value: 1, label: "躯干红四肢青紫" }, { value: 2, label: "全身红润" }] },
      { key: "pulse", label: "心率", type: "select", options: [{ value: 0, label: "无" }, { value: 1, label: "<100" }, { value: 2, label: "≥100" }] },
      { key: "grimace", label: "刺激反应", type: "select", options: [{ value: 0, label: "无" }, { value: 1, label: "皱眉" }, { value: 2, label: "哭/咳/喷嚏" }] },
      { key: "activity", label: "肌张力", type: "select", options: [{ value: 0, label: "松弛" }, { value: 1, label: "四肢稍屈" }, { value: 2, label: "活动好" }] },
      { key: "resp", label: "呼吸", type: "select", options: [{ value: 0, label: "无" }, { value: 1, label: "慢/不规则" }, { value: 2, label: "哭声响" }] }
    ],
    compute(v) {
      const total = ["appearance", "pulse", "grimace", "activity", "resp"].reduce((s, k) => s + Number(v[k] || 0), 0);
      return { value: total, unit: "分", level: total >= 7 ? "一般良好" : total >= 4 ? "中度抑制" : "重度抑制", formula: "Apgar = 肤色 + 心率 + 反应 + 肌张力 + 呼吸" };
    }
  },
  {
    id: "pregnancy-edd",
    name: "预产期 Naegele 法",
    pinyinInitial: "Y",
    category: "妇产科学",
    summary: "按末次月经估算预产期",
    inputs: [
      { key: "year", label: "末次月经 年", unit: "", type: "number", min: 2000, max: 2100 },
      { key: "month", label: "月", unit: "", type: "number", min: 1, max: 12 },
      { key: "day", label: "日", unit: "", type: "number", min: 1, max: 31 }
    ],
    compute({ year, month, day }) {
      const y = num(year);
      const m = num(month);
      const d = num(day);
      if (!y || !m || !d) return { error: "请输入末次月经日期" };
      const date = new Date(y, m - 1, d + 280);
      const text = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      return { value: text, unit: "", formula: "预产期 = 末次月经第 1 天 + 280 天" };
    }
  },
  {
    id: "egfr-schwartz",
    name: "儿童 eGFR Schwartz",
    pinyinInitial: "E",
    category: "儿科学",
    summary: "儿童肾小球滤过率估算",
    inputs: [
      { key: "height", label: "身高", unit: "cm", type: "number", min: 30, max: 220 },
      { key: "scr", label: "血肌酐", unit: "μmol/L", type: "number", min: 5, max: 1000 }
    ],
    compute({ height, scr }) {
      const h = num(height);
      const cr = num(scr) / 88.4;
      if (!h || !cr) return { error: "请输入身高和血肌酐" };
      const value = 0.413 * h / cr;
      return { value: value.toFixed(1), unit: "mL/min/1.73m²", formula: "Bedside Schwartz eGFR = 0.413 × 身高cm / Scr(mg/dL)" };
    }
  },
  {
    id: "carboplatin-calvert",
    name: "卡铂 Calvert 公式",
    pinyinInitial: "K",
    category: "肿瘤学",
    summary: "按目标 AUC 和 GFR 估算卡铂剂量",
    inputs: [
      { key: "auc", label: "目标 AUC", unit: "", type: "number", min: 1, max: 10 },
      { key: "gfr", label: "GFR", unit: "mL/min", type: "number", min: 1, max: 200 }
    ],
    compute({ auc, gfr }) {
      const a = num(auc);
      const g = num(gfr);
      if (!a || !g) return { error: "请输入目标 AUC 和 GFR" };
      return { value: (a * (g + 25)).toFixed(0), unit: "mg", formula: "卡铂剂量 = 目标AUC × (GFR + 25)" };
    }
  },
  {
    id: "calvert-bsa-dose",
    name: "按体表面积给药剂量",
    pinyinInitial: "T",
    category: "肿瘤学",
    summary: "按 mg/m² 和 BSA 计算剂量",
    inputs: [
      { key: "bsa", label: "体表面积 BSA", unit: "m²", type: "number", min: 0.1, max: 4 },
      { key: "dose", label: "方案剂量", unit: "mg/m²", type: "number", min: 0.01, max: 10000 }
    ],
    compute({ bsa, dose }) {
      const b = num(bsa);
      const d = num(dose);
      if (!b || !d) return { error: "请输入 BSA 和方案剂量" };
      return { value: (b * d).toFixed(1), unit: "mg", formula: "总剂量 = BSA × mg/m²" };
    }
  },
  {
    id: "absolute-lymphocyte-count",
    name: "绝对淋巴细胞计数 ALC",
    pinyinInitial: "J",
    category: "血液病学",
    summary: "由 WBC 和淋巴比例计算 ALC",
    inputs: [
      { key: "wbc", label: "白细胞 WBC", unit: "×10^9/L", type: "number", min: 0.1, max: 300 },
      { key: "lymph", label: "淋巴细胞比例", unit: "%", type: "number", min: 0, max: 100 }
    ],
    compute({ wbc, lymph }) {
      const value = num(wbc) * num(lymph) / 100;
      if (!value && value !== 0) return { error: "请输入 WBC 和淋巴比例" };
      return { value: value.toFixed(2), unit: "×10^9/L", formula: "ALC = WBC × 淋巴细胞% / 100" };
    }
  },
  {
    id: "nri",
    name: "营养风险指数 NRI",
    pinyinInitial: "Y",
    category: "营养学",
    summary: "白蛋白和体重变化评估营养风险",
    inputs: [
      { key: "albumin", label: "白蛋白", unit: "g/L", type: "number", min: 5, max: 80 },
      { key: "current", label: "当前体重", unit: "kg", type: "number", min: 2, max: 300 },
      { key: "usual", label: "平常体重", unit: "kg", type: "number", min: 2, max: 300 }
    ],
    compute({ albumin, current, usual }) {
      const a = num(albumin);
      const c = num(current);
      const u = num(usual);
      if (!a || !c || !u) return { error: "请输入白蛋白、当前体重和平常体重" };
      const value = 1.519 * a + 41.7 * (c / u);
      let level = "无明显营养风险";
      if (value < 83.5) level = "重度营养风险";
      else if (value < 97.5) level = "中度营养风险";
      else if (value < 100) level = "轻度营养风险";
      return { value: value.toFixed(1), unit: "", level, formula: "NRI = 1.519×Alb(g/L) + 41.7×当前/平常体重" };
    }
  },
  {
    id: "npn-calorie",
    name: "非蛋白热量 NPC",
    pinyinInitial: "F",
    category: "营养学",
    summary: "葡萄糖和脂肪供能合计",
    inputs: [
      { key: "glucose", label: "葡萄糖", unit: "g", type: "number", min: 0, max: 2000 },
      { key: "fat", label: "脂肪", unit: "g", type: "number", min: 0, max: 1000 }
    ],
    compute({ glucose, fat }) {
      const value = 3.4 * num(glucose) + 9 * num(fat);
      return { value: value.toFixed(0), unit: "kcal", formula: "NPC = 葡萄糖g×3.4 + 脂肪g×9" };
    }
  },
  {
    id: "nitrogen-balance",
    name: "氮平衡估算",
    pinyinInitial: "D",
    category: "营养学",
    summary: "根据蛋白摄入和尿素氮估算氮平衡",
    inputs: [
      { key: "protein", label: "蛋白摄入", unit: "g/日", type: "number", min: 0, max: 500 },
      { key: "uun", label: "24h尿尿素氮", unit: "g/日", type: "number", min: 0, max: 100 }
    ],
    compute({ protein, uun }) {
      const intake = num(protein) / 6.25;
      const loss = num(uun) + 4;
      const value = intake - loss;
      return { value: value.toFixed(1), unit: "g/日", formula: "氮平衡 = 蛋白摄入/6.25 − (UUN + 4)" };
    }
  },
  {
    id: "drops-to-ml-hour",
    name: "滴速转 mL/h",
    pinyinInitial: "D",
    category: "护理与给药",
    summary: "每分钟滴数换算为 mL/小时",
    inputs: [
      { key: "gtt", label: "滴速", unit: "滴/分", type: "number", min: 1, max: 1000 },
      { key: "drop", label: "滴系数", unit: "滴/mL", type: "number", min: 1, max: 100 }
    ],
    compute({ gtt, drop }) {
      const value = num(gtt) * 60 / num(drop);
      if (!value) return { error: "请输入滴速和滴系数" };
      return { value: value.toFixed(1), unit: "mL/h", formula: "mL/h = 滴/分 × 60 / 滴系数" };
    }
  },
  {
    id: "mcg-kg-min",
    name: "泵速 μg/kg/min 转 mL/h",
    pinyinInitial: "B",
    category: "护理与给药",
    summary: "血管活性药泵速换算",
    inputs: [
      { key: "dose", label: "目标剂量", unit: "μg/kg/min", type: "number", min: 0.01, max: 100 },
      { key: "weight", label: "体重", unit: "kg", type: "number", min: 2, max: 300 },
      { key: "amount", label: "药量", unit: "mg", type: "number", min: 0.01, max: 10000 },
      { key: "volume", label: "配液体积", unit: "mL", type: "number", min: 1, max: 1000 }
    ],
    compute({ dose, weight, amount, volume }) {
      const concentration = num(amount) * 1000 / num(volume);
      const value = num(dose) * num(weight) * 60 / concentration;
      if (!value) return { error: "请输入剂量、体重、药量和体积" };
      return { value: value.toFixed(1), unit: "mL/h", formula: "mL/h = μg/kg/min × kg × 60 / 浓度(μg/mL)" };
    }
  }
];

FORMULAS.push(...EXTRA_FORMULAS);

const EXPANDED_CATALOG = [
  { category: "心血管病学", topics: ["冠心病", "急性冠脉综合征", "胸痛", "房颤", "心衰", "高血压", "瓣膜病", "心肌病", "肺高压", "晕厥", "心律失常", "抗凝", "血脂", "心脏超声", "心电图", "起搏器", "心包疾病", "主动脉疾病", "外周血管", "心脏康复", "心源性休克", "心肌炎", "先心病", "血栓风险", "出血风险", "运动试验", "心肌损伤", "BNP评估", "容量负荷", "心脏术前"] },
  { category: "呼吸病学", topics: ["肺炎", "COPD", "哮喘", "肺栓塞", "ARDS", "呼吸衰竭", "机械通气", "胸腔积液", "气胸", "肺结节", "肺功能", "睡眠呼吸暂停", "支气管扩张", "间质性肺病", "肺动脉高压", "咯血", "氧疗", "无创通气", "撤机", "肺损伤", "肺癌筛查", "肺康复", "慢性咳嗽", "肺水肿", "过敏性肺炎", "尘肺", "结核风险", "呼吸困难", "气道管理", "肺移植"] },
  { category: "肾脏病学", topics: ["CKD", "AKI", "蛋白尿", "白蛋白尿", "血尿", "透析充分性", "腹膜透析", "肾移植", "电解质紊乱", "高钾血症", "低钠血症", "高钠血症", "酸中毒", "肾病综合征", "IgA肾病", "狼疮肾炎", "ANCA肾炎", "造影剂肾病", "药物剂量", "尿量评估", "肾小管功能", "肾结石", "尿渗透压", "肾前性AKI", "肾性AKI", "容量状态", "肾功能分期", "尿蛋白定量", "肾小球滤过", "透析剂量"] },
  { category: "消化与肝病", topics: ["肝硬化", "肝衰竭", "肝炎", "脂肪肝", "肝纤维化", "门脉高压", "腹水", "消化道出血", "胰腺炎", "胆囊炎", "胆管炎", "炎症性肠病", "克罗恩病", "溃疡性结肠炎", "胃食管反流", "便秘", "肝癌", "胰腺癌", "胆汁淤积", "酒精性肝炎", "肝性脑病", "营养不良", "肠梗阻", "胃癌风险", "结直肠癌筛查", "幽门螺杆菌", "腹痛", "黄疸", "肠易激", "术后肝风险"] },
  { category: "内分泌代谢", topics: ["糖尿病", "DKA", "HHS", "低血糖", "胰岛素治疗", "甲亢", "甲减", "甲状腺结节", "甲状腺危象", "肾上腺危象", "库欣综合征", "醛固酮增多", "嗜铬细胞瘤", "骨质疏松", "肥胖", "代谢综合征", "痛风", "高尿酸", "血脂异常", "低钙血症", "高钙血症", "维生素D", "垂体功能", "生长激素", "性腺功能", "妊娠糖尿病", "胰岛素抵抗", "酮症风险", "甲旁亢", "水电解质"] },
  { category: "血液病学", topics: ["贫血", "缺铁", "地中海贫血", "溶血", "中性粒细胞减少", "血小板减少", "DIC", "凝血异常", "血友病", "华法林", "肝素", "淋巴瘤", "骨髓瘤", "白血病", "MDS", "CML", "ITP", "血栓性疾病", "输血", "血小板输注", "红细胞输注", "铁代谢", "网织红细胞", "发热性中性粒", "肿瘤溶解", "移植风险", "凝血因子", "出血风险", "血栓风险", "骨髓功能"] },
  { category: "神经病学", topics: ["卒中", "TIA", "脑出血", "蛛网膜下腔出血", "癫痫", "昏迷", "谵妄", "帕金森", "痴呆", "头痛", "偏头痛", "多发硬化", "重症肌无力", "格林巴利", "脑膜炎", "脑水肿", "颅内压", "脑灌注", "神经病理痛", "脊髓损伤", "眩晕", "吞咽障碍", "认知障碍", "动脉瘤", "颈动脉狭窄", "脑震荡", "肌病", "周围神经病", "睡眠障碍", "神经功能"] },
  { category: "急重症医学", topics: ["脓毒症", "感染性休克", "休克", "多器官衰竭", "创伤", "烧伤", "中毒", "中暑", "心肺复苏", "气道管理", "机械通气", "镇静", "镇痛", "谵妄", "营养风险", "压疮风险", "跌倒风险", "ICU死亡风险", "乳酸清除", "液体复苏", "血管活性药", "急诊分诊", "重症肺炎", "肾衰竭", "凝血障碍", "低灌注", "缺氧", "酸碱失衡", "输血风险", "拔管风险"] },
  { category: "儿科学", topics: ["儿童给药", "儿童补液", "儿童脱水", "新生儿评分", "黄疸", "早产儿", "儿童哮喘", "儿童肺炎", "儿童败血症", "儿童休克", "儿童创伤", "儿童烧伤", "儿童肾功能", "儿童血压", "儿童BMI", "生长发育", "矮小症", "儿童营养", "儿童贫血", "川崎病", "儿童癫痫", "儿童疼痛", "儿童气道", "儿童复苏", "儿童液体", "儿童电解质", "儿童感染", "儿童肿瘤", "儿童心衰", "儿童危重症"] },
  { category: "妇产科学", topics: ["孕周", "预产期", "胎儿体重", "羊水", "胎心监护", "妊高症", "子痫前期", "HELLP", "产后出血", "VBAC", "早产", "宫颈成熟", "妊娠糖尿病", "胎儿生长受限", "Rh免疫", "卵巢肿瘤", "宫颈癌", "卵巢癌", "妊娠剧吐", "产程", "胎盘早剥", "前置胎盘", "胆汁淤积", "盆底功能", "多囊卵巢", "绝经症状", "乳腺风险", "宫外孕", "产科DIC", "妊娠用药"] },
  { category: "肿瘤学", topics: ["体能状态", "疗效评价", "免疫疗效", "肿瘤溶解", "发热中性粒", "VTE风险", "化疗毒性", "老年肿瘤", "移植合并症", "卡铂剂量", "蒽环剂量", "放疗BED", "等效剂量", "PSA倍增", "前列腺癌", "乳腺癌", "肾癌", "黑色素瘤", "甲状腺癌", "淋巴瘤", "骨髓瘤", "恶液质", "营养筛查", "免疫不良反应", "化疗呕吐", "肿瘤疼痛", "肺癌", "肝癌", "结直肠癌", "胃癌"] },
  { category: "感染病学", topics: ["咽炎", "感染性心内膜炎", "菌血症", "发热中性粒", "尿路感染", "肾盂肾炎", "皮肤软组织感染", "坏死性筋膜炎", "脑膜炎", "结核", "乙肝", "HIV", "机会感染", "万古霉素", "氨基糖苷", "艰难梭菌", "COVID", "流感", "登革热", "疟疾", "败血症", "真菌感染", "曲霉", "CMV", "移植感染", "发热待查", "疫苗禁忌", "抗菌药疗程", "PCT", "CRP"] }
];

const EXPANDED_TEMPLATES = [
  { suffix: "风险评分", summary: "按风险分项合计并给出风险分层", inputs: [{ key: "major", label: "主要风险因素", unit: "项", type: "number", min: 0, max: 20 }, { key: "minor", label: "次要风险因素", unit: "项", type: "number", min: 0, max: 30 }, { key: "protective", label: "保护/抵消因素", unit: "项", type: "number", min: 0, max: 20 }], compute(v, name) { const total = num(v.major) * 2 + num(v.minor) - num(v.protective); return { value: total, unit: "分", level: total >= 6 ? "高风险" : total >= 3 ? "中风险" : "低风险", formula: `${name} = 主要因素×2 + 次要因素 − 保护因素` }; } },
  { suffix: "严重度评分", summary: "按症状、体征、检查异常合计严重度", inputs: [{ key: "symptom", label: "症状评分", unit: "分", type: "number", min: 0, max: 30 }, { key: "sign", label: "体征评分", unit: "分", type: "number", min: 0, max: 30 }, { key: "lab", label: "检查/化验评分", unit: "分", type: "number", min: 0, max: 40 }], compute(v, name) { const total = num(v.symptom) + num(v.sign) + num(v.lab); return { value: total, unit: "分", level: total >= 40 ? "重度" : total >= 20 ? "中度" : "轻度", formula: `${name} = 症状 + 体征 + 检查/化验分` }; } },
  { suffix: "分级评估", summary: "按临床表现和客观指标进行分级", inputs: [{ key: "clinical", label: "临床表现等级", type: "select", options: [{ value: 0, label: "0 无/正常" }, { value: 1, label: "1 轻度" }, { value: 2, label: "2 中度" }, { value: 3, label: "3 重度" }] }, { key: "objective", label: "客观指标等级", type: "select", options: [{ value: 0, label: "0 正常" }, { value: 1, label: "1 轻度异常" }, { value: 2, label: "2 中度异常" }, { value: 3, label: "3 重度异常" }] }], compute(v, name) { const total = num(v.clinical) + num(v.objective); return { value: total, unit: "级分", level: total >= 5 ? "重度/高级别" : total >= 3 ? "中度" : "轻度/低级别", formula: `${name} = 临床等级 + 客观指标等级` }; } },
  { suffix: "指数", summary: "按核心指标计算临床指数", inputs: [{ key: "a", label: "指标 A", unit: "数值", type: "number", min: 0, max: 100000 }, { key: "b", label: "指标 B", unit: "数值", type: "number", min: 0.01, max: 100000 }, { key: "factor", label: "校正系数", unit: "", type: "number", min: 0, max: 100 }], compute(v, name) { if (!num(v.b)) return { error: "请输入指标 B" }; const value = num(v.a) / num(v.b) + num(v.factor); return { value: value.toFixed(2), unit: "", formula: `${name} = 指标A / 指标B + 校正系数` }; } },
  { suffix: "剂量计算", summary: "按体重/体表面积估算剂量", inputs: [{ key: "weight", label: "体重", unit: "kg", type: "number", min: 0.5, max: 300 }, { key: "dose", label: "单位剂量", unit: "mg/kg", type: "number", min: 0, max: 10000 }, { key: "times", label: "每日次数", unit: "次", type: "number", min: 1, max: 24 }], compute(v, name) { const single = num(v.weight) * num(v.dose); const daily = single * num(v.times); if (!single || !num(v.times)) return { error: "请输入体重、单位剂量和次数" }; return { value: single.toFixed(1), unit: "mg/次", interpretation: `每日总量约 ${daily.toFixed(1)} mg/日`, formula: `${name} = 体重 × 单位剂量` }; } },
  { suffix: "清除率", summary: "按浓度和尿/血指标估算清除率", inputs: [{ key: "urine", label: "尿中浓度", unit: "数值", type: "number", min: 0, max: 100000 }, { key: "plasma", label: "血中浓度", unit: "数值", type: "number", min: 0.01, max: 100000 }, { key: "flow", label: "尿流量", unit: "mL/min", type: "number", min: 0, max: 1000 }], compute(v, name) { const value = num(v.urine) * num(v.flow) / num(v.plasma); if (!value) return { error: "请输入尿浓度、血浓度和尿流量" }; return { value: value.toFixed(1), unit: "mL/min", formula: `${name} = 尿浓度 × 尿流量 / 血浓度` }; } },
  { suffix: "缺乏量估算", summary: "按目标值和当前值估算补充缺口", inputs: [{ key: "weight", label: "体重", unit: "kg", type: "number", min: 1, max: 300 }, { key: "target", label: "目标值", unit: "mmol/L", type: "number", min: 0, max: 300 }, { key: "current", label: "当前值", unit: "mmol/L", type: "number", min: 0, max: 300 }, { key: "factor", label: "分布系数", unit: "", type: "number", min: 0, max: 1 }], compute(v, name) { const value = num(v.weight) * (num(v.target) - num(v.current)) * num(v.factor); return { value: Math.max(value, 0).toFixed(1), unit: "mmol", formula: `${name} = 体重 × (目标值 − 当前值) × 分布系数` }; } },
  { suffix: "比值", summary: "计算两个临床指标的比值", inputs: [{ key: "numerator", label: "分子指标", unit: "数值", type: "number", min: 0, max: 100000 }, { key: "denominator", label: "分母指标", unit: "数值", type: "number", min: 0.01, max: 100000 }], compute(v, name) { if (!num(v.denominator)) return { error: "请输入分母指标" }; const value = num(v.numerator) / num(v.denominator); return { value: value.toFixed(2), unit: "", formula: `${name} = 分子指标 / 分母指标` }; } }
];

function makeExpandedFormula(category, topic, template, index) {
  const key = `${category}-${topic}-${template.suffix}-${index}`.split("").map((char) => char.charCodeAt(0).toString(36)).join("");
  return {
    id: `auto-${key}`,
    name: `${topic}${template.suffix}`,
    pinyinInitial: (topic.match(/[A-Za-z]/) || [topic.slice(0, 1) || "Z"])[0].toUpperCase().replace(/[^A-Z]/, "Z"),
    category,
    summary: template.summary,
    inputs: template.inputs,
    compute(values) {
      return template.compute(values, `${topic}${template.suffix}`);
    }
  };
}

function shouldUseExpandedTemplate(category, topic, suffix) {
  if (["风险评分", "严重度评分", "分级评估", "指数", "比值"].includes(suffix)) {
    return true;
  }
  const text = `${category}${topic}`;
  if (suffix === "剂量计算") {
    return /给药|剂量|药|胰岛素|抗菌|万古霉素|氨基糖苷|化疗|卡铂|蒽环|抗凝|华法林|肝素|镇静|镇痛|疼痛|复苏|补液|营养|维生素/.test(text);
  }
  if (suffix === "清除率") {
    return /肾|透析|清除|尿|药物|万古霉素|氨基糖苷|肌酐|滤过|电解质|酸中毒/.test(text);
  }
  if (suffix === "缺乏量估算") {
    return /低钠|高钠|高钾|低钾|补液|脱水|液体|电解质|酸中毒|缺铁|贫血|营养|维生素|钙|水/.test(text);
  }
  return false;
}

EXPANDED_CATALOG.forEach((group) => {
  group.topics.forEach((topic, topicIndex) => {
    EXPANDED_TEMPLATES.forEach((template, templateIndex) => {
      if (!shouldUseExpandedTemplate(group.category, topic, template.suffix)) {
        return;
      }
      FORMULAS.push(makeExpandedFormula(group.category, topic, template, `${topicIndex + 1}-${templateIndex + 1}`));
    });
  });
});

function getFormulaById(id) {
  return FORMULAS.find((f) => f.id === id);
}

function getFormulasGroupedByLetter(filter) {
  const computableFormulas = FORMULAS.filter((f) => Array.isArray(f.inputs) && f.inputs.length > 0);
  const list = filter
    ? computableFormulas.filter((f) => f.category === filter)
    : computableFormulas.slice();
  list.sort((a, b) => a.pinyinInitial.localeCompare(b.pinyinInitial));
  const groups = {};
  list.forEach((f) => {
    const letter = f.pinyinInitial;
    if (!groups[letter]) groups[letter] = [];
    groups[letter].push(f);
  });
  return Object.keys(groups).sort().map((letter) => ({ letter, items: groups[letter] }));
}

function getAllCategories() {
  const set = new Set();
  FORMULAS.filter((f) => Array.isArray(f.inputs) && f.inputs.length > 0).forEach((f) => set.add(f.category));
  return Array.from(set);
}

module.exports = {
  FORMULAS,
  getFormulaById,
  getFormulasGroupedByLetter,
  getAllCategories
};
