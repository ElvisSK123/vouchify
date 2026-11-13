import { pinyin } from 'pinyin-pro';

const PEOPLE: Record<string, string> = {
  '仇鹏飞': 'Qiu Pengfei', '付东永': 'Fu Dongyong', '侯庆祝': 'Hou Qingzhu', '侯玉祥': 'Hou Yuxiang', '刘传景': 'Liu Chuanjing',
  '宋加希': 'Song Jiaxi', '寇天学': 'Kou Tianxue', '张强': 'Zhang Qiang', '张磊': 'Zhang Lei', '张笑菲': 'Zhang Xiaofei',
  '张金利': 'Zhang Jinli', '朱骋洲': 'Zhu Chengzhou', '李冰': 'Li Bing', '李广跃': 'Li Guangyue', '李景洋': 'Li Jingyang',
  '李磊': 'Li Lei', '杨阳': 'Yang Yang', '林佳音': 'Lin Jiayin', '柴慧颖': 'Chai Huiying', '梁思梦': 'Liang Simeng',
  '王宝睿': 'Wang Baorui', '肖风成': 'Xiao Fengcheng', '胡志刚': 'Hu Zhigang', '谢文涛': 'Xie Wentao', '赵伟': 'Zhao Wei',
  '路宗照': 'Lu Zongzhao', '邢广欣': 'Xing Guangxin', '陆隆隆': 'Lu Longlong', '燕小芹': 'Yan Xiaoqin', '王国妹': 'Wang Guomei',
  '李国凯': 'Li Guokai', '赵润哲': 'Zhao Runzhe', '陈新宇': 'Chen Xinyu', '徐倩倩': 'Xu Qianqian', '王洪才': 'Wang Hongcai',
  '张金霖': 'Zhang Jinlin', '夏沁堃': 'Xia Qinkun',
};

const ORGS: Record<string, string> = {
  '中国电建市政集团卢旺达姆乌巴大坝建设工程项目部': 'STECOL Muvumba Dam Project (Rwanda)',
  '电建市政卢旺达姆乌巴大坝建设工程项目部': 'STECOL Muvumba Dam Project',
  '电建市政卢旺达姆乌巴大坝建设工程项目': 'STECOL Muvumba Dam Project',
  '卢旺达姆乌巴大坝建设工程项目部': 'Muvumba Dam Project',
  '卢旺达姆乌巴大坝建设工程项目': 'Muvumba Dam Project',
  '姆乌巴大坝建设工程项目部': 'Muvumba Dam Project',
  '姆乌巴大坝建设工程项目': 'Muvumba Dam Project',
  '中国电建市政集团卢旺达经理部': 'STECOL Rwanda Branch',
  '中国电建市政集团卢旺达设计建设升级如文帕沙18.5公里道路项目': 'STECOL Rwempasha 18.5 km Road Upgrade Project (Rwanda)',
  '中国电建市政集团卢旺达那基所滋-其利18公里边境道路升级项目': 'STECOL Najisuozi–Qili 18 km Border Road Upgrade Project (Rwanda)',
  '中国电建市政集团坦桑尼亚卡格维拉公路1标段项目部': 'STECOL Tanzania Kagwira Road Lot 1 Project',
  '中国电建市政集团坦桑尼亚坦布跨国公路升级项目二标段项目部': 'STECOL Tanzania–Burundi Cross-border Road Upgrade Lot 2 Project',
  '中国电建市政集团坦桑尼亚设备修理厂': 'STECOL Tanzania Equipment Repair Workshop',
  '中国电建市政集团安哥拉姆班扎新机场项目部': 'STECOL Angola Mbanza Congo New Airport Project',
  '中国电建市政集团科特迪瓦阿比让市环城高速公路项目部': "STECOL Côte d'Ivoire Abidjan Ring Road Project",
  '中国电建市政集团肯尼亚乡村公路552标段项目': 'STECOL Kenya Rural Road Lot 552 Project',
  '中国电建市政集团肯尼亚经理部本部': 'STECOL Kenya Branch Headquarters',
  '中国电建市政集团资金管理中心': 'STECOL Treasury Management Centre',
  '中国电建市政建设集团有限公司': 'STECOL Corporation (PowerChina Municipal)',
  '中国电建市政集团': 'STECOL',
  '电建市政': 'STECOL',
  '中国水电卢旺达那巴龙格河二号水电站项目部': 'Sinohydro Rwanda Nyabarongo II Hydropower Project',
  '中国水电基础局有限公司': 'Sinohydro Foundation Engineering Co., Ltd',
  '中国水电建设集团国际工程有限公司': 'Sinohydro International',
  '电建国际': 'PowerChina International',
  '上海市政工程设计研究总院（集团）有限公司': 'Shanghai Municipal Engineering Design Institute (Group) Co., Ltd',
  '上海恒鑫航运有限公司': 'Shanghai Hengxin Shipping Co., Ltd',
  '义乌市芙满贸易有限公司': 'Yiwu Fuman Trading Co., Ltd',
  '北京众诚鑫盛国际贸易有限公司': 'Beijing Zhongcheng Xinsheng International Trading Co., Ltd',
  '北京力天融通机械有限公司': 'Beijing Litian Rongtong Machinery Co., Ltd',
  '北京恒远诚信国际货运代理有限公司': 'Beijing Hengyuan Chengxin International Freight Forwarding Co., Ltd',
  '北京永兴基业轮胎有限公司': 'Beijing Yongxing Jiye Tyre Co., Ltd',
  '卢旺达八月八贸易有限公司': 'Rwanda August Eight Trading Co., Ltd',
  '卢旺达税务局': 'Rwanda Revenue Authority',
  '君雪竹（北京）汽车科技有限公司': 'Junxuezhu (Beijing) Automotive Technology Co., Ltd',
  '天津斯泰克国际贸易有限公司': 'Tianjin STECOL International Trading Co., Ltd',
  '山东圆友重工科技有限公司': 'Shandong Yuanyou Heavy Industry Technology Co., Ltd',
  '山东科格工程机械有限公司': 'Shandong Kege Construction Machinery Co., Ltd',
  '德州昌益五金机电有限公司': 'Dezhou Changyi Hardware & Electromechanical Co., Ltd',
  '杭州亚太能源科技有限公司': 'Hangzhou Asia-Pacific Energy Technology Co., Ltd',
  '水电十三局天津勘测设计研究院有限公司': 'Sinohydro Bureau 13 Tianjin Survey & Design Institute Co., Ltd',
  '河北建业工程橡胶有限公司': 'Hebei Jianye Engineering Rubber Co., Ltd',
  '深圳能科达机械工程有限公司': 'Shenzhen Nengkeda Machinery Engineering Co., Ltd',
  '金华市星球机械铸钢有限公司': 'Jinhua Xingqiu Machinery Cast Steel Co., Ltd',
  '领先未来科技集团有限公司': 'Lingxian Weilai Technology Group Co., Ltd',
  '河南三一机械有限公司': 'Henan Sany Machinery Co., Ltd',
  '中联重科股份有限公司': 'Zoomlion Heavy Industry Co., Ltd',
  '英泰集团有限公司': 'Yingtai Group Co., Ltd',
  '零星采购供应商（姆乌巴大坝项目）': 'Sundry suppliers (Muvumba Dam Project)',
  '零星采购供应商': 'Sundry suppliers',
  '资金系统虚拟收付款客商': 'Treasury system virtual counterparty',
  '市政用虚拟客商': 'Municipal virtual counterparty',
  '弱风化岩地质条件下分区均质坝施工技术研究': 'R&D: zoned homogeneous dam construction on weakly weathered rock',
  '软岩地基条件下溢洪道高大挡墙稳定性及施工技术研究': 'R&D: stability and construction of high spillway walls on soft-rock foundations',
  '人资部': 'HR Department', '安环部': 'Safety & Environment Department', '工程部': 'Engineering Department',
  '物资部': 'Materials Department', '综合部': 'General Affairs Department', '财务部': 'Finance Department',
  '资金部': 'Treasury Department', '研发中心': 'R&D Centre', '试验室': 'Laboratory', '职工食堂': 'Staff canteen',
  '内部职工': 'Internal staff', '公共项目': 'Shared costs', '经理部': 'Branch office', '代表处': 'Representative office',
  '二级资金中心': 'Secondary treasury centre', '资金中心': 'Treasury centre', '财务公司': 'Finance company',
  '中鲁': 'Zhonglu', '设计院': 'Design institute', '乌干达联合钢铁': 'Uganda United Steel', '坦布二标': 'Tanzania–Burundi Lot 2',
};

const ACCOUNTS: Record<string, string> = {
  '一般修理费': 'General repairs', '上级管理费': 'Head-office management fee', '专用材料': 'Special materials',
  '专门用于研发活动的有关折旧费': 'Depreciation of R&D assets', '专项储备': 'Special reserve', '个人备用金': 'Personal petty cash',
  '个人所得税': 'Personal income tax', '中介机构费用': 'Intermediary fees', '临时安全防护设施设备支出': 'Temporary safety facilities',
  '主营业务成本': 'Cost of main business', '主营业务收入': 'Main business revenue', '人工成本': 'Labour costs',
  '代扣代缴款': 'Withholdings', '代扣代缴税款': 'Taxes withheld', '仪器仪表及试验设备': 'Instruments and test equipment',
  '价款结算': 'Contract settlement', '企业年金': 'Enterprise annuity', '住房公积金': 'Housing provident fund',
  '体检费': 'Medical check-ups', '使用安全生产费用': 'Work safety funds used', '保函手续费': 'Bank guarantee fees',
  '保险费': 'Insurance', '信用减值损失': 'Credit impairment loss', '修理费': 'Repairs', '其他': 'Other',
  '其他与安全生产直接相关的支出': 'Other work-safety costs', '其他个人防护用具': 'Other personal protective equipment',
  '其他中介机构费用': 'Other intermediary fees', '其他应付款': 'Other payables',
  '其他应作进项税额转出的情形': 'Other input VAT transfers out', '其他应收款': 'Other receivables',
  '其他应收款坏账准备': 'Bad-debt provision on other receivables', '其他手续费': 'Other fees', '其他服务费': 'Other service fees',
  '其他机械设备': 'Other machinery', '其他直接费': 'Other direct costs', '内部存款利息收入': 'Interest on internal deposits',
  '内部往来': 'Inter-company accounts', '内部资金融通': 'Internal financing', '内部资金融通利息': 'Internal financing interest',
  '出国人员经费': 'Overseas staff costs', '分包成本': 'Subcontract costs', '利息': 'Interest', '利息支出': 'Interest expense',
  '利息收入': 'Interest income', '制作费': 'Production costs', '办公费': 'Office expenses', '劳务派遣费': 'Labour dispatch fees',
  '劳动保护费': 'Labour protection', '医疗费': 'Medical expenses', '即期结、购汇损益': 'Spot FX gains/losses',
  '原材料': 'Raw materials', '合同履约成本': 'Contract performance costs', '合同负债': 'Contract liabilities',
  '合同资产': 'Contract assets', '商业保险': 'Commercial insurance', '固定资产折旧': 'Fixed-asset depreciation',
  '国际业务应收退税款': 'International tax refunds receivable', '国际业务项目代采款': 'International project procurement on behalf',
  '在途物资': 'Goods in transit', '坏账准备': 'Bad-debt provision', '坏账损失': 'Bad-debt loss',
  '基本住房公积金': 'Basic housing fund', '基本养老保险': 'Basic pension insurance', '基本医疗保险': 'Basic medical insurance',
  '基本工资': 'Basic salary', '境外': 'Overseas', '境外税种': 'Overseas taxes', '增值税': 'VAT', '备用金': 'Petty cash',
  '外部租赁费': 'External rental', '大修理费': 'Major repairs', '失业保险': 'Unemployment insurance',
  '失业保险金': 'Unemployment insurance', '奖金': 'Bonuses', '安全奖励、表彰支出': 'Safety awards',
  '安全生产宣传、教育、培训支出及隐患报告奖励支出': 'Safety training and hazard-reporting rewards',
  '安全生产月、安康杯等安全活动支出': 'Safety campaign activities', '安全生产费用': 'Work safety costs',
  '安全警示、标志、器材支出': 'Safety signs and equipment', '安全风险抵押金': 'Safety risk deposit',
  '完善、改造和维护安全防护设施支出（不含“三同时”初期投入安全设施）': 'Upgrade and maintenance of safety facilities',
  '工会经费': 'Trade union fees', '工伤保险金': 'Work injury insurance', '工程承包业': 'Construction contracting',
  '工程施工': 'Construction works', '工程款': 'Construction payments', '工程物资': 'Construction materials',
  '工程质量保证金': 'Construction quality retention', '工资': 'Wages', '差旅费': 'Travel expenses',
  '已满足合同条件预收款项': 'Advances received (conditions met)', '应交增值税': 'VAT payable', '应交税费': 'Taxes payable',
  '应付履约保证金': 'Performance bonds payable', '应付工程款': 'Construction payables', '应付工程质保金': 'Construction retention payable',
  '应付材料款': 'Materials payable', '应付材料质保金': 'Materials retention payable', '应付民工工资保证金': 'Worker wage deposit payable',
  '应付租金及租赁费': 'Rent payable', '应付职工薪酬': 'Employee benefits payable', '应付设备款': 'Equipment payable',
  '应付设备质保金': 'Equipment retention payable', '应付账款': 'Accounts payable', '应付质量保证金': 'Quality retention payable',
  '应收工程款': 'Construction receivables', '应收账款': 'Accounts receivable', '应收质量保证金': 'Quality retention receivable',
  '应收资金集中管理款': 'Cash-pooling receivable', '待确认可抵扣税款': 'Deductible tax pending confirmation',
  '待认证进项税额': 'Input VAT pending certification', '意外伤害保险': 'Accident insurance', '手续费': 'Fees',
  '折旧费': 'Depreciation', '招投标费用': 'Bidding costs', '拨缴安全生产费用': 'Work safety funds remitted',
  '提取安全生产费用': 'Work safety funds provided', '支护及防治边坡滑坡设施设备支出': 'Slope support and landslide prevention',
  '收入结转': 'Revenue carried forward', '文印费': 'Printing', '施工现场临时用电系统设施设备支出': 'Temporary site power systems',
  '日常运维保养费': 'Routine maintenance', '暂挂款': 'Suspense account', '期末汇率调整损益': 'Period-end FX revaluation',
  '本年利润': 'Current-year profit', '本金': 'Principal', '机械使用费': 'Machinery costs', '机械设备': 'Machinery and equipment',
  '材料': 'Materials', '材料费': 'Materials cost', '水电暖气费': 'Utilities', '水费': 'Water', '汇兑损益': 'Exchange gains/losses',
  '洞口或临边、高处作业或交叉作业等安全防护': 'Edge and work-at-height protection', '燃料及动力费': 'Fuel and power',
  '生育保险金': 'Maternity insurance', '电费': 'Electricity', '直接从事研发活动的在职人员费用': 'R&D staff costs',
  '短期薪酬': 'Short-term pay', '研发支出': 'R&D expenditure', '研发活动直接消耗的材料、燃料和动力费': 'R&D materials, fuel and power',
  '研发费用': 'R&D expenses', '研究开发其他费用': 'Other R&D costs', '社会保险': 'Social insurance', '离职后福利': 'Post-employment benefits',
  '税费': 'Taxes', '第三方检测费': 'Third-party testing', '管理费用': 'Administrative expenses', '累计折旧': 'Accumulated depreciation',
  '经营风险抵押金': 'Operating risk deposit', '结付币种差异': 'Settlement currency difference', '结转': 'Carried forward',
  '绿化、环保费': 'Landscaping and environmental fees', '职工教育经费': 'Staff training', '职工福利费': 'Staff welfare',
  '节日补贴': 'Holiday allowance', '补充医疗保险': 'Supplementary medical insurance', '补贴': 'Allowances', '计提': 'Accrual',
  '计提上缴费': 'Accrued remittances', '设备': 'Equipment', '设定提存计划': 'Defined contribution plan', '财务费用': 'Finance costs',
  '账龄分析法': 'Ageing method', '费用化支出': 'Expensed costs', '资料费': 'Documentation fees', '资金中心': 'Treasury centre',
  '车辆使用费': 'Vehicle running costs', '车辆保险费': 'Vehicle insurance', '车辆修理费': 'Vehicle repairs',
  '车辆年检费': 'Vehicle inspection', '运输设备': 'Transport equipment', '运输费': 'Transport', '进项税额': 'Input VAT',
  '进项税额转出': 'Input VAT transferred out', '通讯费': 'Communication', '配备和更新现场作业人员安全防护用品支出': 'PPE for site workers',
  '银行手续费': 'Bank charges', '间接费用': 'Indirect costs', '防噪声与振动、防辐射和隔离操作等设施设备支出': 'Noise, vibration and radiation protection',
  '防护鞋': 'Safety boots', '预付工程款': 'Construction prepayments', '预付材料款': 'Materials prepayments', '预付账款': 'Prepayments',
  '风险抵押金': 'Risk deposit', '食堂补贴': 'Canteen allowance',
};

const PHRASES: Record<string, string> = {
  '借支个人备用金': 'petty cash advance', '冲备用金': 'offset against petty cash', '备用金代采': 'petty-cash purchase',
  '借支': 'advance', '报销': 'reimbursed', '办理': 'handled', '支付': 'paid', '付': 'paid', '收到': 'received', '归还': 'repaid',
  '代垫': 'advanced on behalf', '代缴纳': 'paid on behalf', '代缴': 'paid on behalf', '划扣': 'debited', '扣': 'deducted',
  '其他费用': 'other expenses', '车辆费用': 'vehicle expenses', '费用': 'costs', '费': 'fees', '款项': 'payment',
  '单据编号': 'Doc No.', '合同': 'contract', '号合同': 'contract', '款': 'payment',
  '物资采购入库': 'materials purchased into stock', '机械使用运输费': 'machinery and transport costs',
  '在途物资入库': 'goods in transit received into stock', '在途物资结算': 'goods in transit settlement',
  '调拨物资入库': 'transferred materials received into stock', '维修领用': 'issued for repairs', '一般修理出库': 'general repairs issue',
  '对下结算': 'subcontractor settlement', '对上结算': 'client settlement', '设备租赁': 'equipment rental',
  '暂时性扣款': 'temporary deduction', '永久性扣款': 'permanent deduction', '质量保证金': 'quality retention',
  '预扣税': 'withholding tax', '履约保证金': 'performance bond', '发放': 'payment of', '员工薪酬': 'employee pay',
  '雇员员工薪酬': 'local staff pay', '雇员工资费用': 'local staff wages', '雇员工资': 'local staff wages', '雇员补助费用': 'local staff allowances',
  '雇员补助费': 'local staff allowances', '雇员补助': 'local staff allowances', '雇员离职工资费用': 'severance pay for local staff',
  '离职雇员工资薪酬': 'pay for departed local staff', '雇员医疗费用': 'local staff medical costs', '雇员医疗费': 'local staff medical costs',
  '雇员单位个人社保个税': 'local staff employer/employee social security and PIT', '雇员单位社保': 'local staff employer social security',
  '雇员': 'local staff', '正式工': 'permanent staff', '员工工资及保险': 'staff wages and insurance', '员工': 'staff',
  '计提': 'accrual of', '补提': 'supplementary accrual of', '工资薪酬': 'pay', '工资': 'wages', '薪酬': 'pay',
  '单位社保': 'employer social security', '个人社保': 'employee social security', '社保': 'social security', '个税': 'PIT',
  '挂账': 'posted', '挂账科目': 'posting account', '国内工资': 'domestic salaries', '国外工资': 'overseas salaries',
  '确认收入、结转成本': 'revenue recognised and cost carried forward', '收入成本': 'revenue and cost', '确认': 'recognition of',
  '（时段法）': '(over-time method)', '时段法': 'over-time method', '结转': 'carry forward', '汇兑损益结转': 'FX gains/losses carried forward',
  '利息计提': 'interest accrual', '支付利息': 'interest paid on', '内部账户期间活期存款利息': 'interest on internal current deposits for the period',
  '内部账户换汇': 'internal account currency exchange', '换汇': 'currency exchange', '买入': 'bought', '卖出': 'sold',
  '人民币内部活期户': 'RMB internal current account ', '卢旺达法郎内部活期户': 'RWF internal current account ',
  '美元内部活期户': 'USD internal current account ', '内部活期人民币户': 'RMB internal current account ',
  '内部活期美元户': 'USD internal current account ', '人民币户': 'RMB account ', '美元户': 'USD account ',
  '美元': 'USD', '人民币': 'RMB', '卢旺达法郎': 'RWF', '肯尼亚先令': 'KES', '元人民币': 'RMB', '元': 'RMB',
  '收到代表处款项': 'received funds from the representative office', '代表处款项': 'representative office funds',
  '绩效奖金': 'performance bonus', '冲销': 'reversal of', '记账凭证': 'journal voucher', '凭证': 'voucher',
  '境内收款': 'domestic receipt', '境内款': 'domestic payment', '境外款': 'overseas payment', '境外调款': 'overseas fund transfer',
  '调款': 'fund transfer', '境外汇款手续费': 'overseas remittance fees', '汇款': 'remittance', '境外': 'overseas', '境内': 'domestic',
  '全额收款': 'received in full', '手续费': 'fee', '扣管理费': 'management fee deducted', '扣手续费': 'fee deducted',
  '管理费': 'management fee', '支付项目': 'paid to project', '结算': 'settlement', '账户': 'account', '账号': 'account', '户': 'account',
  '姆乌巴大坝项目': 'Muvumba Dam Project', '姆乌巴大坝': 'Muvumba Dam', '乌巴大坝': 'Muvumba Dam', '姆乌巴项目': 'Muvumba project',
  '姆乌巴': 'Muvumba', '大坝': 'dam', '项目部': 'project', '项目': 'project', '建设工程': 'construction',
  '爆破': 'blasting', '第三方机构调查评估费用': 'third-party survey and assessment fees', '混凝土骨料原材检测费': 'concrete aggregate testing fees',
  '检测费': 'testing fees', '第三方检测费': 'third-party testing fees', '电费': 'electricity', '水费': 'water', '伙食费': 'meal costs',
  '中方人员': 'Chinese staff', '过节费': 'holiday allowance', '清明': 'Qingming', '元旦': 'New Year', '春节': 'Spring Festival',
  '中秋': 'Mid-Autumn', '端午': 'Dragon Boat', '国庆': 'National Day', '汇率为': 'exchange rate', '汇率': 'exchange rate',
  '合计': 'total', '共计': 'total', '兑': 'to', '小水电站系统': 'small hydropower system', '小水电': 'small hydropower',
  '柜子': 'cabinets', '税费': 'taxes', '拦污栅': 'trash rack', '清关': 'customs clearance', '运费': 'freight', '入账': 'posted',
  '皮卡': 'pickup', '刹车盘': 'brake discs', '网络费用': 'internet costs', '网费': 'internet', '话费': 'phone bills',
  '泡沫板': 'foam boards', '海关仓储费': 'customs storage fees', '海关税费': 'customs duties', '海关': 'customs',
  '仓储费': 'storage fees', '肩灯': 'shoulder lamps', '医疗费用': 'medical costs', '医疗费': 'medical costs', '采购': 'purchase of',
  '钢钉': 'steel nails', '工器具': 'tools', '煤气': 'gas', '生活物资': 'living supplies', '汽油': 'petrol', '柴油': 'diesel',
  '配件': 'spare parts', '行李箱': 'suitcase', '补税费用': 'tax adjustment', '补税': 'tax adjustment', '内户': 'internal account',
  '置换': 'swap', '其他直接费': 'other direct costs', '新增': 'additional', '二百人': '200 people', '工伤险': 'work injury insurance',
  '其他应收款': 'other receivables', '其他应付款': 'other payables', '绿化环保费': 'landscaping and environmental fees',
  '其他一般修理': 'other general repairs', '一般修理': 'general repairs', '文印费': 'printing', '保函手续费': 'guarantee fees',
  '预付款保函': 'advance payment guarantee', '保函': 'guarantee', '收入': 'revenue', '成本': 'cost',
  '退回': 'returned', '人工资': ' persons’ wages', '银行扣手续费': 'bank fee deducted', '处理': 'disposal of', '处置': 'disposal of',
  '轮胎': 'tyres', '机油': 'engine oil', '废旧物资': 'scrap materials', '废旧轮胎材料款': 'scrap tyre proceeds', '车检所': 'vehicle inspection centre',
  '营销基金': 'marketing fund', '设备折旧费用': 'equipment depreciation', '折旧费用': 'depreciation', '折旧': 'depreciation',
  '质量管理先进集体及先进个人奖金': 'quality management excellence awards', '工人先锋号': 'Worker Pioneer award',
  '先进生产（工作）者奖金': 'outstanding worker bonus', '奖金': 'bonus', '探坑占用土地费用': 'test pit land-use fees',
  '开挖探坑费用': 'test pit excavation costs', '生凭': 'voucher generated', '调整': 'adjustment of', '厂验费用': 'factory inspection fees',
  '食堂物资采购费用': 'canteen supplies purchase', '食堂物资费用': 'canteen supplies', '食堂物资费': 'canteen supplies', '食堂物资': 'canteen supplies',
  '保安费用': 'security services', '车水费': 'truckloads of water', '商务车': 'business car', '保养费': 'servicing', '保养': 'servicing',
  '破碎站': 'crushing plant', '高压电': 'high-voltage power', '维修费用': 'repair costs', '维修费': 'repairs', '维修': 'repair',
  '修理费用': 'repair costs', '修理费': 'repairs', '车辆修理费': 'vehicle repairs', '打印机': 'printer', '进口': 'import', '泵管': 'pump pipes',
  '劳保用品': 'PPE', '物资': 'materials', '玻璃钢管': 'FRP pipes', '钢筋': 'rebar', '拉条及螺母': 'tie rods and nuts',
  '发电机组': 'generator sets', '破碎锤': 'breaker hammers', '设备': 'equipment', '临时进口延期费用': 'temporary import extension fees',
  '临时进口': 'temporary import', '延期': 'extension', '散货': 'bulk cargo', '司机补助费用': 'driver allowance', '司机补助': 'driver allowance',
  '液体垃圾清理费用': 'liquid waste removal', '固体垃圾清理费用': 'solid waste removal', '垃圾清理费用': 'waste removal',
  '补发': 'back pay of', '律师费': 'legal fees', '轻卡': 'light truck', '保险费用': 'insurance', '保险费': 'insurance', '保险': 'insurance',
  '车辆保险费用': 'vehicle insurance', '车辆': 'vehicle', '泵车': 'pump truck', '差旅费': 'travel expenses', '安全生产费用': 'work safety costs',
  '安全生产': 'work safety', '融资用于': 'financing for', '融资': 'financing', '用于': 'for', '关于': 'regarding', '欠款划贷': 'arrears loan transfer',
  '欠款': 'arrears', '划贷': 'loan transfer', '转贷': 'on-lending', '贷款': 'loan', '分包款': 'subcontract payments', '分包': 'subcontract',
  '物资采购': 'materials procurement', '设备采购': 'equipment procurement', '季度': 'quarter', '国贸公司': 'trading company',
  '北方公司': 'Northern company', '资金管理中心': 'Treasury Management Centre', '内部资金融通': 'internal financing', '利息': 'interest',
  '营业外收入': 'non-operating income', '营业外支出': 'non-operating expenses', '罚款': 'fine', '押金': 'deposit', '租金': 'rent',
  '租赁费': 'rental', '租赁': 'rental', '设备租赁费': 'equipment rental', '运输费': 'transport', '运输': 'transport', '油料': 'fuel',
  '燃油': 'fuel', '加油': 'refuelling', '水泥': 'cement', '钢材': 'steel', '砂石': 'aggregates', '炸药': 'explosives', '雷管': 'detonators',
  '办公用品': 'office supplies', '办公费': 'office expenses', '招待费': 'entertainment', '业务招待费': 'business entertainment',
  '签证': 'visa', '机票': 'air tickets', '体检': 'medical check-up', '培训': 'training', '工作签': 'work permit', '签证费': 'visa fees',
  '回国': 'home leave', '探亲': 'home visit', '路费': 'travel fare', '住宿': 'accommodation', '餐费': 'meals', '房租': 'house rent',
  '营业执照': 'business licence', '印花税': 'stamp duty', '所得税': 'income tax', '增值税': 'VAT', '进项税': 'input VAT', '销项税': 'output VAT',
  '预缴': 'prepaid', '缴纳': 'payment of', '缴': 'payment of', '申报': 'filing', '退税': 'tax refund', '发票': 'invoice',
  '年度': 'annual', '年': '', '月份': '', '份': '', '及': 'and', '和': 'and', '与': 'and', '等': 'etc.', '的': '', '为': '', '至': 'to', '从': 'from',
  '第': 'no.', '批': 'batch', '期': 'period', '次': 'times', '号': '', '个': '', '共': 'total', '中方': 'Chinese', '外籍': 'expatriate',
  '人员': 'staff', '职工': 'staff', '工人': 'workers', '司机': 'driver', '保安': 'security', '厨师': 'cook', '翻译': 'interpreter',
  '新': 'new', '旧': 'old', '本': 'this', '上': 'previous', '下': 'next', '全年': 'full year', '半年': 'half year', '周转': 'turnover',
};

const EXTRA: Record<string, string> = {
  '报': 'reported', '卢旺达': 'Rwanda', '用': 'for', '人': 'persons', '补': 'supplementary', '废': 'scrap', '大巴': 'bus',
  '临时': 'temporary', '营地': 'camp', '主营地': 'main camp', '营地生活用': 'camp living use', '公务出差': 'business trip',
  '出差补助': 'travel allowance', '出差': 'business trip', '账单': 'bill', '海外': 'overseas', '在': 'in', '国内': 'domestic',
  '电': 'power', '当地': 'local', '导致村民房屋裂痕赔': 'compensation for cracks in villagers’ houses', '赔偿': 'compensation',
  '卢法郎': 'RWF', '法郎': 'francs', '台': 'units', '一': 'one', '二': 'two', '三': 'three', '四': 'four', '五': 'five',
  '六': 'six', '九': 'nine', '十': 'ten', '两': 'two', '转永久': 'converted to permanent', '台转永久': 'units converted to permanent',
  '监测仪器': 'monitoring instruments', '监测仪器电缆': 'monitoring instrument cables', '柜': 'cabinet', '联合钢铁': 'United Steel',
  '内部资金调拨': 'internal fund transfer', '资金调拨': 'fund transfer', '调拨': 'transfer', '退': 'refund', '离职': 'resigned',
  '冲': 'offset', '转': 'transfer', '部': 'department', '出口内销分配': 'export/domestic sales allocation', '研发': 'R&D',
  '劳动节': 'Labour Day', '入库': 'received into stock', '使用出库': 'issued for use', '出库': 'issued from stock', '整': 'whole',
  '姆鸟巴': 'Muvumba', '姆乌': 'Muvumba', '往来': 'current account', '给': 'to', '海阳市': 'Haiyang', '马建筑机械有限公司': 'Ma Construction Machinery Co., Ltd',
  '国内调拨': 'domestic transfer', '现': 'now', '划拨税务局': 'transferred to tax authority', '税务局': 'tax authority', '附加': 'surcharge',
  '金属': 'metal', '大板': 'flatbed', '大板车': 'flatbed truck', '两辆大板车': 'two flatbed trucks', '自卸车': 'dump truck',
  '台自卸车': 'dump trucks', '自卸车三方险': 'dump truck third-party insurance', '条双钩安全带': 'double-hook safety harnesses',
  '华仕海运': 'Huashi Shipping', '华仕': 'Huashi', '海运': 'sea freight', '网银系统带出金额': 'amount from online banking system',
  '垃圾清理': 'waste removal', '位': 'persons', '总计': 'total', '芒果': 'mango', '型抱箍': 'type clamps', '减水剂': 'water reducer',
  '坦桑': 'Tanzania', '一箱': 'one box', '二箱': 'two boxes', '集装箱': 'container', '二集装箱': 'two containers', '变压器': 'transformer',
  '堆存': 'storage', '环境': 'environment', '环境监测': 'environmental monitoring', '资金': 'funds', '申请转': 'request transfer',
  '中介机构': 'intermediary', '规模绩效': 'scale performance', '利润分成': 'profit sharing', '黄卡换': 'yellow card renewal',
  '黄卡': 'yellow card', '安哥拉姆班扎': 'Angola Mbanza', '机场': 'airport', '农民工': 'migrant workers', '保证金': 'deposit',
  '王丹': 'Wang Dan', '道路维护': 'road maintenance', '检测退': 'test refund', '原': 'original', '无卢法郎币种': 'no RWF currency',
  '质量管理先进': 'quality management excellence', '收': 'received', '预': 'advance', '仪器': 'instruments', '集采': 'central procurement',
  '科目': 'account', '一级': 'level-1', '工程': 'works', '相关': 'related', '币种有误': 'wrong currency', '管': 'pipes',
  '报质量月条幅': 'quality month banners', '条幅': 'banners', '质量月': 'quality month', '医药': 'medicine', '交通': 'transport',
  '张闭孔': 'closed-cell sheets', '闭孔': 'closed-cell', '米面油': 'rice, flour and oil', '由于': 'due to', '金额': 'amount',
  '卢法郎存在差异': 'RWF difference', '存在差异': 'difference', '按': 'per', '公务用车': 'official vehicle', '银行金额': 'bank amount',
  '粗牙螺母': 'coarse-thread nuts', '台交通': 'units transport', '限速器安装': 'speed limiter installation', '限速器': 'speed limiter',
  '洒水车': 'water truck', '型螺栓': 'type bolts', '乌干达': 'Uganda', '二车': 'two trucks', '五车': 'five trucks', '前五车': 'first five trucks',
  '徐工装载机减速机': 'XCMG loader reducer', '徐工': 'XCMG', '装载机': 'loader', '减速机': 'reducer', '拌合站': 'batching plant',
  '旅行': 'travel', '止水带': 'waterstops', '激振器': 'vibrator', '调查': 'survey', '生态流量水泵': 'ecological flow pumps',
  '水泵': 'water pump', '管件接头': 'pipe fittings', '地线': 'earth wire', '打印标识': 'printed signs', '注销': 'cancellation',
  '行李': 'luggage', '拉条': 'tie rods', '螺栓': 'bolts', '螺母': 'nuts', '电缆': 'cables', '挖掘机': 'excavator', '推土机': 'bulldozer',
  '压路机': 'roller', '搅拌车': 'mixer truck', '发电机': 'generator', '水泥罐': 'cement silo', '油罐': 'fuel tank', '轮胎款': 'tyre payment',
  '安全帽': 'helmets', '反光背心': 'reflective vests', '安全带': 'safety harnesses', '雨衣': 'raincoats', '雨鞋': 'rain boots',
  '手套': 'gloves', '口罩': 'masks', '灭火器': 'fire extinguishers', '急救箱': 'first-aid kits', '标识牌': 'signboards',
  '村民': 'villagers', '房屋': 'houses', '裂痕': 'cracks', '赔': 'compensation', '捐赠': 'donation', '社区': 'community',
  '会议': 'meeting', '会议费': 'meeting costs', '咨询费': 'consulting fees', '审计费': 'audit fees', '评估费': 'assessment fees',
  '律师': 'lawyer', '翻译费': 'translation fees', '快递费': 'courier fees', '邮寄': 'postage', '电话费': 'phone bills',
  '水电费': 'utilities', '电费单': 'electricity bill', '生活用水': 'domestic water', '生活': 'living', '物业': 'property',
  '宿舍': 'dormitory', '厨房': 'kitchen', '食堂': 'canteen', '蔬菜': 'vegetables', '肉': 'meat', '大米': 'rice', '面粉': 'flour',
  '食用油': 'cooking oil', '饮用水': 'drinking water', '桶装水': 'bottled water', '煤': 'coal', '木炭': 'charcoal',
  '斯泰克': 'STECOL', '有误': 'error', '标段': 'lot', '水': 'water', '更': 'change', '车': 'truck', '站': 'station',
  '滑坡': 'landslide', '外': 'external', '安全': 'safety', '自来水': 'tap water', '自来': 'tap', '水质': 'water quality',
  '固体': 'solid', '混凝土': 'concrete', '燃料': 'fuel', '液体燃料': 'liquid fuel', '机械': 'machinery', '证明': 'certificate',
  '保护': 'protection', '因': 'due to', '节': 'festival', '七': 'seven', '八': 'eight', '螺杆': 'screws', '轴承': 'bearings',
  '拖车': 'trailer', '信息变更': 'information change', '皮带': 'belts', '点火枪': 'ignition guns', '不锈钢': 'stainless steel',
  '税单': 'tax receipt', '特种': 'special', '洗洁精': 'detergent', '水桶': 'buckets', '核销': 'write-off', '履约': 'performance',
  '局': 'bureau', '交纳': 'payment of', '分别': 'respectively', '减值': 'impairment', '安全基金': 'safety fund', '出国': 'overseas',
  '劳务': 'labour', '经营基金': 'operating fund', '实验室': 'laboratory', '会计': 'accounting', '结汇': 'FX settlement',
  '跨月': 'cross-month', '币差额': 'currency difference', '有限公司': 'Co., Ltd', '股份有限公司': 'Co., Ltd', '集团': 'Group',
  '交来': 'paid in', '笔': 'items', '证考试': 'certificate exam', '考试': 'exam', '存储': 'storage', '鄂破': 'jaw crusher',
  '那巴龙格河': 'Nyabarongo River', '那巴龙格': 'Nyabarongo', '那基所兹': 'Najisuozi', '调入': 'transferred in',
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const CN_DIGITS: Record<string, number> = { '一': 1, '二': 2, '三': 3, '四': 4 };

/**
 * Standard Chinese accounting vocabulary (chart of accounts, voucher fields, common expenses).
 * Lowest priority: the project-specific lists above win when both have a word.
 */
const GENERAL: Record<string, string> = {
  // Voucher and ledger fields
  '日期': 'date', '凭证号': 'voucher no.', '凭证字号': 'voucher no.', '凭证字': 'voucher type', '凭证': 'voucher', '摘要': 'description',
  '科目': 'account', '科目名称': 'account name', '科目编码': 'account code', '科目代码': 'account code', '借方': 'debit', '贷方': 'credit',
  '借方金额': 'debit amount', '贷方金额': 'credit amount', '借贷方向': 'debit/credit', '方向': 'direction', '金额': 'amount',
  '合计': 'total', '小计': 'subtotal', '总计': 'grand total', '余额': 'balance', '期初余额': 'opening balance', '期末余额': 'closing balance',
  '附件': 'attachments', '附单据': 'attached documents', '单据': 'document', '单据号': 'document no.', '备注': 'remarks', '说明': 'notes',
  '数量': 'quantity', '单价': 'unit price', '单位': 'unit', '币种': 'currency', '汇率': 'exchange rate', '原币': 'original currency',
  '本币': 'base currency', '制单': 'prepared by', '制单人': 'prepared by', '审核': 'reviewed by', '审核人': 'reviewed by',
  '记账': 'posted by', '记账人': 'posted by', '出纳': 'cashier', '会计': 'accountant', '主管': 'supervisor', '经办人': 'handled by',
  '财务主管': 'finance supervisor', '领款人': 'payee', '收款人': 'payee', '付款人': 'payer', '往来单位': 'counterparty',
  '供应商': 'supplier', '客户': 'customer', '员工': 'employee', '职员': 'staff', '部门': 'department', '项目部': 'project office',
  '项目': 'project', '合同': 'contract', '合同号': 'contract no.', '发票': 'invoice', '发票号': 'invoice no.', '发票号码': 'invoice no.',
  '支票号': 'cheque no.', '支票': 'cheque', '结算方式': 'payment method', '付款方式': 'payment method', '用途': 'purpose', '事由': 'reason',
  // Payment words
  '付款': 'payment', '收款': 'receipt', '转账': 'transfer', '支付': 'pay', '报销': 'reimbursement', '借款': 'loan', '还款': 'repayment',
  '预付': 'prepaid', '预付款': 'advance payment', '预收': 'received in advance', '退款': 'refund', '现金': 'cash', '银行': 'bank',
  '银行存款': 'bank deposits', '库存现金': 'cash on hand', '备用金': 'petty cash', '押金': 'deposit', '保证金': 'security deposit',
  '质保金': 'retention money', '工程款': 'construction payment', '进度款': 'progress payment', '结算款': 'settlement payment',
  // Chart of accounts
  '应付账款': 'accounts payable', '应收账款': 'accounts receivable', '其他应付款': 'other payables', '其他应收款': 'other receivables',
  '预付账款': 'prepayments', '预收账款': 'advances from customers', '应付职工薪酬': 'employee benefits payable', '应付工资': 'wages payable',
  '应交税费': 'taxes payable', '应交税金': 'taxes payable', '增值税': 'VAT', '进项税额': 'input VAT', '销项税额': 'output VAT',
  '所得税': 'income tax', '个人所得税': 'personal income tax', '税金': 'taxes', '税费': 'taxes and fees', '印花税': 'stamp duty',
  '短期借款': 'short-term loans', '长期借款': 'long-term loans', '实收资本': 'paid-in capital', '资本公积': 'capital reserve',
  '盈余公积': 'surplus reserve', '本年利润': 'current-year profit', '利润分配': 'profit distribution', '未分配利润': 'retained earnings',
  '固定资产': 'fixed assets', '累计折旧': 'accumulated depreciation', '折旧': 'depreciation', '无形资产': 'intangible assets',
  '在建工程': 'construction in progress', '工程施工': 'construction work', '原材料': 'raw materials', '库存商品': 'inventory',
  '周转材料': 'turnover materials', '低值易耗品': 'low-value consumables', '主营业务收入': 'main business revenue',
  '主营业务成本': 'cost of main business', '其他业务收入': 'other business revenue', '其他业务成本': 'other business costs',
  '营业外收入': 'non-operating income', '营业外支出': 'non-operating expenses', '管理费用': 'administrative expenses',
  '财务费用': 'finance costs', '销售费用': 'selling expenses', '制造费用': 'manufacturing overhead', '合同成本': 'contract costs',
  '合同履约成本': 'contract fulfilment costs', '内部往来': 'internal current account',
  // Common expenses
  '工资': 'wages', '薪酬': 'salaries', '奖金': 'bonus', '福利费': 'welfare expenses', '社保': 'social security', '社会保险': 'social insurance',
  '差旅费': 'travel expenses', '办公费': 'office expenses', '运输费': 'transport costs', '运费': 'freight', '租金': 'rent', '租赁费': 'lease costs',
  '水电费': 'utilities', '电费': 'electricity', '水费': 'water', '油费': 'fuel', '燃油费': 'fuel', '燃料费': 'fuel', '维修费': 'repairs',
  '修理费': 'repairs', '招待费': 'entertainment', '业务招待费': 'business entertainment', '手续费': 'bank charges', '利息': 'interest',
  '通讯费': 'communication', '电话费': 'telephone', '网费': 'internet', '保险费': 'insurance', '咨询费': 'consulting fees',
  '审计费': 'audit fees', '律师费': 'legal fees', '培训费': 'training', '材料费': 'materials cost', '人工费': 'labour cost',
  '机械费': 'machinery cost', '机械使用费': 'machinery usage', '设备': 'equipment', '车辆': 'vehicles', '分包': 'subcontract',
  '分包款': 'subcontract payment', '劳务费': 'labour services', '伙食费': 'meals', '餐费': 'meals', '住宿费': 'accommodation',
  '机票': 'air tickets', '签证费': 'visa fees', '快递费': 'courier', '安保费': 'security services', '清洁费': 'cleaning',
  '差额': 'difference', '本币差额': 'base-currency difference', '补助': 'allowance', '应收款': 'receivable', '应付款': 'payable',
};

const ALL = new Map<string, string>([
  ...Object.entries(GENERAL),
  ...Object.entries(ACCOUNTS).map(([k, v]) => [k, v.toLowerCase()] as [string, string]),
  ...Object.entries(EXTRA),
  ...Object.entries(PHRASES),
  ...Object.entries(ORGS),
  ...Object.entries(PEOPLE),
]);
const MAX_KEY = Math.max(...[...ALL.keys()].map((k) => k.length));
const HAN = /[㐀-鿿]/;

function fallback(run: string) {
  const py = pinyin(run, { toneType: 'none', type: 'array' }).join('');
  return py.charAt(0).toUpperCase() + py.slice(1);
}

function scan(text: string) {
  const out: string[] = [];
  let unknown = '';
  const flush = () => {
    if (unknown) out.push(` ${fallback(unknown)} `);
    unknown = '';
  };
  for (let i = 0; i < text.length;) {
    if (!HAN.test(text[i])) {
      flush();
      out.push(text[i]);
      i++;
      continue;
    }
    let hit = '';
    for (let len = Math.min(MAX_KEY, text.length - i); len > 0; len--) {
      const piece = text.slice(i, i + len);
      if (ALL.has(piece)) { hit = piece; break; }
    }
    if (hit) {
      flush();
      out.push(` ${ALL.get(hit)} `);
      i += hit.length;
    } else {
      unknown += text[i];
      i++;
    }
  }
  flush();
  return out.join('');
}

function prepare(s: string) {
  const month = (n: string) => MONTHS[Number(n) - 1] ?? n;
  return s
    .replace(/(\d{4})年(\d{1,2})月(\d{1,2})日/g, (_, y, m, d) => ` ${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y} `)
    .replace(/(\d{4})年(\d{1,2})月份?/g, (_, y, m) => ` ${month(m)} ${y} `)
    .replace(/(\d{4})年度?/g, ' $1 ')
    .replace(/(\d{1,2}(?:[、,，]\d{1,2})+)月份?/g, (_, ms: string) => ` ${ms.split(/[、,，]/).map(month).join(', ')} `)
    .replace(/(\d{1,2})月份?/g, (_, m) => ` ${month(m)} `)
    .replace(/([一二三四]|\d)季度/g, (_, q) => ` Q${CN_DIGITS[q] ?? q} `)
    .replace(/(\d+(?:\.\d+)?)万/g, (_, n) => ` ${(Number(n) * 10000).toLocaleString('en-US')} `)
    .replace(/第(\d+(?:-\d+)?)期/g, ' no. $1 ')
    .replace(/第(\d+(?:-\d+)?)批/g, ' batch $1 ')
    .replace(/第([一二三四五六七八九十])批/g, (_, n) => ` batch ${'一二三四五六七八九十'.indexOf(n) + 1} `)
    .replace(/第(\d+(?:-\d+)?)次/g, ' no. $1 ')
    .replace(/(\d+(?:-\d+)?)次爆破/g, ' blasts $1 ')
    .replace(/第(\d+(?:-\d+)?)车/g, ' trucks $1 ')
    .replace(/([\w\])-])号(?=[）)】\]合]|$)/g, '$1')
    .replace(/（号）/g, '')
    .replace(/[（(]人[）)]/g, '(RMB)')
    .replace(/补(\d+)/g, ' supplement $1 ')
    .replace(/\\/g, ' / ');
}

function tidy(s: string) {
  return s
    .replace(/【/g, ' [').replace(/】/g, '] ')
    .replace(/（/g, ' (').replace(/）/g, ') ')
    .replace(/[，、]/g, ', ').replace(/[：:]/g, ': ').replace(/[；;]/g, '; ').replace(/。/g, '. ')
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\[\s+/g, '[').replace(/\s+\]/g, ']')
    .replace(/\s+([,.;:])/g, '$1')
    .replace(/,\s*,/g, ',')
    .replace(/\(\s*\)/g, '')
    .trim();
}

export const hasChinese = (s: string) => HAN.test(s);

export function translatePreparer(s: string): string {
  const auto = s.match(/^市政机制生凭(\d+)$/);
  if (auto) return `System auto-voucher ${auto[1]}`;
  return PEOPLE[s] ?? translateParty(s);
}

export function translatePeriod(s: string): string {
  const m = s.match(/^(\d{4})[.\-/年](\d{1,2})/);
  return m ? `${MONTHS[Number(m[2]) - 1] ?? m[2]} ${m[1]}` : s;
}

const STATUS: Record<string, string> = { 已记账: 'Posted', 未记账: 'Not posted', 已审核: 'Reviewed', 未审核: 'Not reviewed' };
export const translateStatus = (s: string) => STATUS[s] ?? translateText(s);

export function translateText(s: string): string {
  if (!s || !HAN.test(s)) return s;
  const exact = ALL.get(s.trim());
  if (exact) return exact.charAt(0).toUpperCase() + exact.slice(1);
  const out = tidy(scan(prepare(s)));
  return out.charAt(0).toUpperCase() + out.slice(1);
}

export function translateAccount(path: string): string {
  if (!HAN.test(path)) return path;
  return path
    .split('\\')
    .map((seg) => ACCOUNTS[seg] ?? translateText(seg))
    .join(' / ');
}

export function translateParty(s: string): string {
  if (!s || !HAN.test(s)) return s;
  return ORGS[s] ?? PEOPLE[s] ?? translateText(s);
}

const CURRENCIES: Record<string, string> = { '人民币': 'CNY', '卢旺达法郎': 'RWF', '美元': 'USD', '肯尼亚先令': 'KES', '欧元': 'EUR', '坦桑尼亚先令': 'TZS', '乌干达先令': 'UGX' };
export const currencyCode = (s: string) => CURRENCIES[s.trim()] ?? (s.trim().toUpperCase().slice(0, 5) || 'CNY');

export function untranslatedRuns(s: string): string[] {
  const runs: string[] = [];
  let unknown = '';
  const text = prepare(s);
  for (let i = 0; i < text.length;) {
    if (!HAN.test(text[i])) { if (unknown) runs.push(unknown); unknown = ''; i++; continue; }
    let hit = 0;
    for (let len = Math.min(MAX_KEY, text.length - i); len > 0; len--) if (ALL.has(text.slice(i, i + len))) { hit = len; break; }
    if (hit) { if (unknown) runs.push(unknown); unknown = ''; i += hit; } else { unknown += text[i]; i++; }
  }
  if (unknown) runs.push(unknown);
  return runs;
}

/**
 * For printed vouchers: translates any Chinese left in a value, turns full-width punctuation into normal
 * characters, and removes whatever Chinese characters remain, so the output is English only.
 */
export function englishOnly(s: string): string {
  if (!s) return s;
  let out = HAN.test(s) ? translateText(s) : s;
  out = out.normalize('NFKC').replace(/[、。]/g, ', ').replace(/[　-〿㐀-䶿一-鿿豈-﫿]/g, ' ');
  return out.replace(/\s+/g, ' ').replace(/\s+([,.;:)])/g, '$1').replace(/\(\s*\)/g, '').trim();
}
