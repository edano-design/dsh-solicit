/**
 * dsh-solicit 2.0.0 — 请示体公文面板（DSH 0.3 Web 客户端 bundle）
 *
 * 设计要点（相对 1.1.0）：
 * - 浏览器模块改用 DSH 0.3 的 factory 形态，不再 import 客户端内部包；
 * - composer 链按 DSH 0.3 的 PendingApproval / PendingQuestion 契约接管；
 * - 公文正文写入实际请示事项（去掉“请审定/请批示”等套话），拟办意见按
 *   (Recommended)/（推荐）自动标示倾向；
 * - 批示输入固定在卡片底部、自动聚焦、Enter 提交 / Shift+Enter 换行、
 *   自动增高；不再监听 window 的全局 Enter；
 * - 样式在 apply 内用 ctx.effect 注入、卸载时移除；
 * - 所有模型/会话信息通过插槽标准 props 读取，不直接依赖宿主服务。
 */
window.__ModuleLoader__.load({
	id: "dsh-solicit",
	factory(require) {
		const React = require("react");
		const h = React.createElement;
		const { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } = React;

		const NS = "solicit";

		// ── 样式：公文纸面（固定白纸黑字） + 主题化批示栏 ──────────────────
		const CSS = `
.sol-root{padding:6px calc(var(--dsh-composer-side-clearance) + 16px) 10px;display:flex;justify-content:center}
.sol-root,.sol-root *{box-sizing:border-box}
.sol-card{width:100%;max-width:var(--dsh-chat-content-width);max-height:min(78vh,660px);display:flex;flex-direction:column;border:1px solid var(--dsw-alias-border-l2-darkmode-thin);border-radius:14px;background:var(--dsw-specific-input-major);box-shadow:var(--dsw-shadow-lv2);color:var(--dsw-alias-label-primary);overflow:hidden;--dsh-scrollbar-thumb:var(--dsw-alias-scrollbar-bg-l2);--dsh-scrollbar-thumb-hover:var(--dsw-alias-scrollbar-hover-l2)}
.sol-paper{flex:1 1 auto;min-height:0;background:#fff;color:#000;border:none;overflow-y:auto;overflow-x:hidden;position:relative;--dsh-scrollbar-thumb:rgba(0,0,0,.2);--dsh-scrollbar-thumb-hover:rgba(0,0,0,.35)}
.sol-sheet{position:relative;padding:44px 40px 24px;color:#000;font-family:'Times New Roman','仿宋_GB2312','FangSong_GB2312','方正仿宋_GBK','方正仿宋简体','FangSong','仿宋','STFangsong','华文仿宋',serif;--sol-red:#c8102e;zoom:var(--sol-zoom,1)}
.sol-headnum{position:absolute;top:16px;left:0;right:0;padding:0 40px;font-family:'Times New Roman','黑体','SimHei',sans-serif;font-size:12px;line-height:16px}
.sol-urgency{position:absolute;top:34px;left:40px;font-family:'Times New Roman','黑体','SimHei',sans-serif;font-size:13px;letter-spacing:2px}
.sol-orgflag{text-align:center;margin-top:26px;font-family:'Times New Roman','方正小标宋简体','方正小标宋_GBK','华文中宋','STZhongsong','SimSun',serif;font-weight:700;color:var(--sol-red);font-size:32px;line-height:1.25;letter-spacing:1px}
.sol-orgflag-file{font-size:22px;letter-spacing:4px;margin-left:6px}
.sol-docno-row{display:flex;justify-content:space-between;align-items:baseline;margin-top:26px;padding:0 1em;font-size:15px;line-height:22px}
.sol-docno{letter-spacing:1px}
.sol-signer-label{font-family:'Times New Roman','仿宋_GB2312','FangSong_GB2312','方正仿宋_GBK','方正仿宋简体','FangSong','仿宋','STFangsong','华文仿宋',serif}
.sol-signer-name{font-family:'Times New Roman','楷体_GB2312','楷体','KaiTi','STKaiti',serif}
.sol-redline{border-top:2px solid var(--sol-red);margin-top:5px}
.sol-title{margin-top:26px;text-align:center;font-family:'Times New Roman','方正小标宋简体','方正小标宋_GBK','华文中宋','STZhongsong','SimSun',serif;font-weight:700;font-size:21px;line-height:1.6}
.sol-addressee{margin-top:16px;font-size:16px;line-height:2}
.sol-body{margin-top:2px;font-size:16px;line-height:2;color:#000}
.sol-body p{margin:0;text-indent:2em;white-space:pre-wrap;overflow-wrap:anywhere}
.sol-body .sol-h1{font-family:'Times New Roman','黑体','SimHei',sans-serif;margin-top:6px}
.sol-body .sol-h2{font-family:'Times New Roman','楷体_GB2312','楷体','KaiTi','STKaiti',serif;margin-top:2px}
.sol-attnote{margin-top:14px;text-indent:2em;font-size:16px;line-height:2}
.sol-attblock{margin-top:6px;padding-top:8px;border-top:1px dashed #999}
.sol-atttitle{font-family:'Times New Roman','黑体','SimHei',sans-serif;font-size:15px;margin-bottom:6px}
.sol-attcontent{font-size:15px;line-height:1.9;white-space:pre-wrap;word-break:break-all}
.sol-attmono{font-family:var(--ds-font-family-code,monospace);font-size:13px;line-height:1.7;background:#f6f6f6;border:1px solid #e2e2e2;padding:8px 10px;white-space:pre-wrap;word-break:break-all}
.sol-sign{position:relative;height:150px;margin-top:64px}
.sol-sign-col{position:absolute;right:4em;bottom:56px;display:flex;flex-direction:column;align-items:center}
.sol-sign-name{font-size:16px;white-space:nowrap}
.sol-sign-date{font-size:16px;white-space:nowrap}
.sol-seal{position:absolute;left:50%;bottom:-15px;width:140px;height:140px;pointer-events:none;opacity:.92;transform:translateX(-50%)}
.sol-seal-text{font-size:13px;letter-spacing:0;fill:var(--sol-red)}
.sol-seal-star{font-size:48px;fill:var(--sol-red)}
.sol-notes{margin-top:24px}
.sol-notes-line-thick{border-top:1.5px solid #000}
.sol-copy{padding:5px 1em 4px;font-size:13px;line-height:1.8}
.sol-print{display:flex;justify-content:space-between;padding:4px 1em 6px;font-size:13px;line-height:1.8}
.sol-pageno{text-align:right;padding-right:1em;margin-top:4px;font-size:13px}
.sol-bar{flex:0 0 auto;display:flex;flex-direction:column;gap:8px;padding:12px 16px 14px;border-top:1px solid var(--dsw-alias-border-l2-darkmode-thin);background:var(--dsw-specific-input-major);color:var(--dsw-alias-label-primary);max-height:48vh;overflow-y:auto}
.sol-bar-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.sol-bar-label{font-family:'仿宋_GB2312','FangSong_GB2312','方正仿宋_GBK','方正仿宋简体','FangSong','仿宋','STFangsong','华文仿宋',serif;font-size:14px;line-height:20px;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.sol-bar-spacer{flex:1 1 auto;min-width:0}
.sol-hint{font-size:12px;line-height:16px;color:var(--dsw-alias-label-tertiary);white-space:nowrap}
.sol-qblock{display:flex;flex-direction:column;gap:8px}
.sol-qhead{font-size:12px;line-height:16px;color:var(--dsw-alias-label-tertiary)}
.sol-chips{display:flex;flex-wrap:wrap;gap:8px}
.sol-chip{appearance:none;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;padding:5px 10px;text-align:left;cursor:pointer}
.sol-chip:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.sol-chip-selected{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);color:var(--dsw-alias-brand-primary)}
.sol-chip:disabled,.sol-btn:disabled{opacity:.5;cursor:default}
.sol-custom{display:block;width:100%;min-height:44px;max-height:180px;resize:none;overflow-y:auto;padding:8px 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:14px;line-height:1.7;outline:none}
.sol-custom:focus{border-color:var(--dsw-alias-brand-primary)}
.sol-custom::placeholder{color:var(--dsw-alias-label-tertiary)}
.sol-bar-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.sol-btn{appearance:none;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;padding:6px 12px;cursor:pointer;white-space:nowrap}
.sol-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.sol-btn-ghost{border-color:transparent;color:var(--dsw-alias-label-secondary)}
.sol-btn-ghost:hover:not(:disabled){color:var(--dsw-alias-label-primary)}
.sol-btn-primary{border-color:transparent;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary-foreground,#fff)}
.sol-btn-primary:hover:not(:disabled){filter:brightness(1.08)}
.sol-error{color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:16px;overflow-wrap:anywhere}
@media (max-width:720px){.sol-sheet{padding:36px 22px 18px}.sol-orgflag{font-size:22px}.sol-orgflag-file{font-size:16px}.sol-title{font-size:18px}.sol-bar{padding:10px 12px 12px}}
`;
		const PRINT_CSS = "@page{size:A4;margin:18mm 20mm}html,body{margin:0;padding:0;background:#fff}body{padding:14px 0}.sol-paper{max-height:none!important;overflow:visible!important;border:none!important;box-shadow:none!important;border-radius:0!important}.sol-sheet{zoom:1!important}" + CSS;
		// 内置字体来源：华南师范大学生命科学学院官网
		// https://life.scnu.edu.cn/a/20220309/5508.html
		const FONT_ASSETS = {
			fangSong: "fangsong-gb2312-9a8dbf807ec5.ttf",
			xiaoBiaoSong: "fzxbs-jian-c40d694cc853.ttf",
		};
		function fontAssetUrl(file) {
			const ref = "plugins/dsh-solicit/assets/" + file;
			if (typeof document !== "undefined" && document.baseURI) return new URL(ref, document.baseURI).href;
			return ref;
		}
		function fontFacesCss() {
			return "@font-face{font-family:\"仿宋_GB2312\";src:url(\"" + fontAssetUrl(FONT_ASSETS.fangSong) + "\") format(\"truetype\");font-weight:400;font-style:normal;font-display:swap}\n"
				+ "@font-face{font-family:\"方正小标宋简体\";src:url(\"" + fontAssetUrl(FONT_ASSETS.xiaoBiaoSong) + "\") format(\"truetype\");font-weight:700;font-style:normal;font-display:swap}";
		}

		// ── 基本工具 ──────────────────────────────────────────────────────
		function msgOf(cause) {
			return cause instanceof Error ? cause.message : String(cause);
		}
		function currentYear() {
			return new Date().getFullYear();
		}
		function dateText() {
			const d = new Date();
			return d.getFullYear() + "年" + (d.getMonth() + 1) + "月" + d.getDate() + "日";
		}
		function zeroPad(n, w) {
			let s = String(n);
			while (s.length < w) s = "0" + s;
			return s;
		}
		function sanitizeLabel(value) {
			return String(value).replace(/[\\/:*?"<>|]/g, "_").trim().slice(0, 16);
		}

		// ── 配置与发文字号（沿用 1.1 的 localStorage 键，升级不丢设置）────
		const CONFIG_DEFAULTS = {
			org: "个人智能管理与控制委员会办公室",
			short: "智委办",
			series: "请",
			addressee: "委员会主任办公室",
			signer: "智能体",
		};
		function loadConfig() {
			let stored = {};
			try {
				if (typeof localStorage !== "undefined") {
					const raw = localStorage.getItem("dsh.solicit.config");
					if (raw) stored = JSON.parse(raw);
				}
			} catch (e) { /* keep defaults */ }
			const merged = {};
			for (const k in CONFIG_DEFAULTS) merged[k] = CONFIG_DEFAULTS[k];
			for (const k2 in stored) if (typeof stored[k2] === "string" && stored[k2] !== "") merged[k2] = stored[k2];
			return merged;
		}
		function nextSerial(cfg) {
			const year = currentYear();
			let state = { year: year, n: 0 };
			try {
				if (typeof localStorage !== "undefined") {
					const raw = localStorage.getItem("dsh.solicit.serial");
					if (raw) {
						const parsed = JSON.parse(raw);
						if (parsed && typeof parsed === "object") state = parsed;
					}
				}
			} catch (e) { /* fall through */ }
			if (state.year !== year) state = { year: year, n: 0 };
			state.n = (Number(state.n) || 0) + 1;
			try {
				if (typeof localStorage !== "undefined") localStorage.setItem("dsh.solicit.serial", JSON.stringify(state));
			} catch (e) { /* non-fatal */ }
			return {
				text: cfg.short + cfg.series + "〔" + year + "〕" + state.n + "号",
				n: state.n,
				year: year,
			};
		}
		const serialCache = new Map();
		function useSerial(key, cfg) {
			return useMemo(function () {
				if (serialCache.has(key)) return serialCache.get(key);
				const allocated = nextSerial(cfg);
				serialCache.set(key, allocated);
				if (serialCache.size > 50) {
					const first = serialCache.keys().next().value;
					serialCache.delete(first);
				}
				return allocated;
			}, [key, cfg]);
		}

		// ── 公文缩放（局部缩放，不依赖宿主页面缩放）──────────────────────
		const ZOOM_KEY = "dsh.solicit.zoom";
		const ZOOM_MIN = 70;
		const ZOOM_MAX = 200;
		const ZOOM_STEP = 10;
		const ZOOM_DEFAULT = 110;
		function clampZoom(value) {
			const n = Math.round(Number(value) / ZOOM_STEP) * ZOOM_STEP;
			if (!Number.isFinite(n)) return ZOOM_DEFAULT;
			return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, n));
		}
		function loadZoom() {
			try {
				if (typeof localStorage !== "undefined") {
					const raw = localStorage.getItem(ZOOM_KEY);
					if (raw !== null && raw !== "") return clampZoom(raw);
				}
			} catch (e) { /* keep default */ }
			return ZOOM_DEFAULT;
		}
		function persistZoom(value) {
			try {
				if (typeof localStorage !== "undefined") localStorage.setItem(ZOOM_KEY, String(value));
			} catch (e) { /* non-fatal */ }
		}
		function useZoom() {
			const [zoom, setZoomState] = useState(loadZoom);
			const setZoom = useCallback(function (next) {
				const value = clampZoom(next);
				setZoomState(value);
				persistZoom(value);
			}, []);
			const stepZoom = useCallback(function (direction) {
				setZoomState(function (current) {
					const value = clampZoom(current + direction * ZOOM_STEP);
					persistZoom(value);
					return value;
				});
			}, []);
			return [zoom, setZoom, stepZoom];
		}
		function useCardWheelZoom(cardRef, stepZoom) {
			useEffect(function () {
				const el = cardRef.current;
				if (!el || typeof el.addEventListener !== "function") return undefined;
				function onWheel(event) {
					if (event.deltaY === 0) return;
					if (!event.ctrlKey && !event.metaKey) return;
					event.preventDefault();
					stepZoom(event.deltaY < 0 ? 1 : -1);
				}
				el.addEventListener("wheel", onWheel, { passive: false });
				return function () { el.removeEventListener("wheel", onWheel, false); };
			}, [cardRef, stepZoom]);
		}
		function zoomKeyEvent(event, stepZoom, setZoom) {
			if (!event.ctrlKey && !event.metaKey) return false;
			if (event.altKey) return false;
			if (event.key === "=" || event.key === "+") {
				event.preventDefault();
				stepZoom(1);
				return true;
			}
			if (event.key === "-" || event.key === "_") {
				event.preventDefault();
				stepZoom(-1);
				return true;
			}
			if (event.key === "0") {
				event.preventDefault();
				setZoom(100);
				return true;
			}
			return false;
		}

		// ── 文书要素组装 ──────────────────────────────────────────────────
		const PUNCT_MAP = { ",": "，", ":": "：", ";": "；", "!": "！", "?": "？", "(": "（", ")": "）", "[": "［", "]": "］" };
		function normalizeText(value) {
			if (value === undefined || value === null) return value;
			const s = String(value);
			let openD = true;
			let openS = true;
			let out = "";
			for (let i = 0; i < s.length; i++) {
				const ch = s.charAt(i);
				const mapped = PUNCT_MAP[ch];
				if (mapped !== undefined) {
					out += mapped;
					continue;
				}
				if (ch === '"') {
					out += openD ? "“" : "”";
					openD = !openD;
					continue;
				}
				if (ch === "'") {
					out += openS ? "‘" : "’";
					openS = !openS;
					continue;
				}
				out += ch;
			}
			return out;
		}
		function prettifyModel(modelId) {
			return String(modelId === undefined || modelId === null ? "" : modelId)
				.split(/[-_\s]+/)
				.filter(function (w) { return w !== ""; })
				.map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); })
				.join(" ");
		}
		const TITLE_TOPIC_MAX = 16;
		function cleanTopicText(s) {
			let t = s;
			t = t.replace(/[。．！？；;，,、\s]+$/g, "");
			t = t.replace(/(请审定|请批示|请指示|请审示|请予批示|妥否|请妥办)[。．！？；;，,、\s]*$/g, "");
			t = t.replace(/(的)?(呈批事项|请示事项|办理事项|有关事项|事项|呈批|请示)[。．！？；;，,、\s]*$/g, "");
			t = t.replace(/[。．！？；;，,、\s]+$/g, "");
			t = t.replace(/（[^）]*）/g, "").replace(/\([^)]*\)/g, "").replace(/【[^】]*】/g, "");
			t = t.replace(/^(关于|请确认|请审定|请批示|请问)[，,：:\s]*/, "");
			t = t.replace(/^请(?=[，,：:\s])[，,：:\s]*/, "");
			t = t.replace(/^(的)/, "");
			t = t.replace(/(吗|呢|与否|的)$/g, "");
			return t.trim();
		}
		function titleTopic(questions) {
			const q = (questions || []).find(function (x) { return x && x.question !== undefined && String(x.question).trim() !== ""; });
			if (q === undefined) return "";
			let s = cleanTopicText(normalizeText(q.question));
			const yesNo = /^(.*?)(是否|能否|可否|要不要|可不可以|应不应该)/.exec(s);
			if (yesNo !== null && yesNo[1].trim() !== "") s = yesNo[1].trim();
			if (s.length > TITLE_TOPIC_MAX) {
				let head = s.slice(0, TITLE_TOPIC_MAX);
				const seps = head.match(/[，,、：；;。．\s]/g);
				if (seps !== null) {
					const cut = head.lastIndexOf(seps[seps.length - 1]);
					if (cut > 3) head = head.slice(0, cut);
				}
				s = head.replace(/[，,、：；;。．\s]+$/g, "").trim();
			}
			return s;
		}
		function questionTypeOf(questions) {
			const q = (questions || []).find(function (x) { return x && x.question !== undefined && String(x.question).trim() !== ""; });
			const text = q !== undefined ? cleanTopicText(normalizeText(q.question)) : "";
			if (/是否|能否|可否|要不要|可不可以|应不应该/.test(text)) return "decision";
			if (/下一步|后续|怎么办|如何|怎样/.test(text)) return "direction";
			return "generic";
		}
		function situationText(raw) {
			let s = normalizeText(raw === undefined || raw === null ? "" : raw).trim();
			s = s.replace(/[。．！？；;，,、\s]+$/g, "");
			s = s.replace(/(请审定|请批示|请指示|请审示|请予批示|妥否|请妥办)[。．！？；;，,、\s]*$/g, "");
			s = s.replace(/[。．！？；;，,、\s]+$/g, "");
			return s === "" ? "" : s + "。";
		}
		const CN_NUMS = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];
		function cnNum(i) {
			return CN_NUMS[i] !== undefined ? CN_NUMS[i] : String(i + 1);
		}
		function schemeLine(option, idx) {
			let first = normalizeText(option.label);
			first = first.replace(/[。．！？；;，,、\s]+$/g, "");
			let desc = option.description !== undefined && String(option.description).trim() !== "" ? normalizeText(option.description) : "";
			if (desc !== "") {
				desc = desc.replace(/[。．！？；;，,、\s]+$/g, "");
				return "（" + cnNum(idx) + "）方案" + cnNum(idx) + "：" + first + "。" + desc + "。";
			}
			return "（" + cnNum(idx) + "）方案" + cnNum(idx) + "：" + first + "。";
		}
		function pizhuOf(option, idx) {
			return "原则同意方案" + cnNum(idx) + "，据此办理。";
		}
		function parseRecommendedLabel(label) {
			const suffix = /\s*(?:\((?:recommended|推荐)\)|（(?:recommended|推荐)）)\s*$/i;
			return suffix.test(label)
				? { label: label.replace(suffix, ""), recommended: true }
				: { label: label, recommended: false };
		}
		function submittedLabel(question, label) {
			const stripped = parseRecommendedLabel(label).label;
			return (question.options || []).some(function (option) { return option.label === stripped; }) ? label : stripped;
		}
		function recommendedSelection(question) {
			const labels = (question.options || []).map(function (option) { return option.label; });
			const candidates = question.multiSelect === true ? labels : labels.slice(0, 1);
			return candidates.filter(function (label) { return parseRecommendedLabel(label).recommended; });
		}
		function tendencyIndex(questions) {
			let start = 0;
			for (let i = 0; i < questions.length; i++) {
				const options = questions[i].options || [];
				const labels = options.map(function (option) { return option.label; });
				const candidates = questions[i].multiSelect === true ? labels : labels.slice(0, 1);
				const found = candidates.findIndex(function (label) { return parseRecommendedLabel(label).recommended; });
				if (found >= 0) return start + found;
				start += labels.length;
			}
			return 0;
		}
		function planReviewOf(questions) {
			if (!Array.isArray(questions) || questions.length !== 1) return undefined;
			const q = questions[0];
			if (!q || !q.intent || q.intent.kind !== "plan-review") return undefined;
			if (typeof q.detail !== "string" || q.multiSelect === true) return undefined;
			const options = Array.isArray(q.options) ? q.options : [];
			if (options.length === 0 || options.length > 2) return undefined;
			const approve = options.find(function (option) { return option && option.label === q.intent.approve; });
			if (approve === undefined) return undefined;
			const decline = options.find(function (option) { return option && option.label !== q.intent.approve; });
			return { id: q.id, question: q.question, plan: q.detail, approve: approve, decline: decline };
		}
		function formatToolArgs(argsRaw) {
			try {
				return JSON.stringify(JSON.parse(argsRaw), null, 2);
			} catch (e) {
				return String(argsRaw);
			}
		}
		function reviewRoleText(value) {
			return String(value === undefined || value === null ? "" : value)
				.replace(/自动审查(?:模型)?\s*(?:（Auto review）)?/gi, "法制科（Auto review）")
				.replace(/审查模型/g, "法制科（Auto review）");
		}

		// ── 文档构建 ──────────────────────────────────────────────────────
		function buildDocument(input) {
			const cfg = input.cfg;
			const kind = input.kind;
			const doc = {
				kind: kind,
				org: cfg.org,
				serialText: input.serial.text,
				signer: input.signer,
				addressee: normalizeText(cfg.addressee),
				headnum: zeroPad(input.serial.n, 6),
				urgency: kind === "approval",
				dateText: input.dateText,
				title: "",
				body: [],
				attachmentNote: [],
				attachments: [],
				optionGroups: [],
				copyTo: "会话运营与执行科，“" + input.label + "”项目部办公室",
				sessionLabel: input.label,
			};

			if (kind === "approval") {
				const toolName = input.toolName || "工具";
				doc.title = "关于请求批准执行" + toolName + "工具命令的请示";
				doc.body.push({ h1: "一、请示缘由" });
				const localizedReason = input.reason !== undefined && input.reason !== null ? String(input.reason) : "";
				const rawReason = input.rawReason !== undefined && input.rawReason !== null ? String(input.rawReason) : "";
				const autoReview = /auto\s*review/i.test(localizedReason + "\n" + rawReason);
				const toolCall = input.toolCall;

				if (autoReview) {
					doc.body.push({ text: "我办拟执行以下操作。该项操作经法制科（Auto review）未予通过，现将有关情况呈报如下：" });
					const shown = localizedReason !== "" ? localizedReason : (rawReason !== "" ? rawReason : "法制科（Auto review）未予通过。");
					doc.body.push({ text: reviewRoleText(normalizeText(shown)) });
					// DSH's Auto review audit text carries the reviewer's reason only when the
					// reviewer supplied one: 'Auto review denied tool "<name>": <reason>'.
					const shownHasDetail = /[：:]\s*\S/.test(shown);
					const rawHasDetail = /^Auto review denied tool "[^"]*"\s*:\s*\S/i.test(rawReason);
					if (!shownHasDetail && rawHasDetail) {
						doc.body.push({ text: normalizeText(rawReason) });
					} else if (!shownHasDetail && !rawHasDetail) {
						doc.body.push({ text: "法制科（Auto review）未在审批请求中给出具体拒绝理由（仅返回拒绝结论）。现将拟执行操作的原文列为附件，请核对后再决定是否批准。" });
						if (rawReason !== "" && normalizeText(rawReason) !== normalizeText(shown)) {
							doc.body.push({ text: normalizeText(rawReason) });
						}
					}
				} else {
					const reason = localizedReason.trim() !== "" ? normalizeText(localizedReason) : "调用" + toolName + "工具。";
					doc.body.push({ text: "我办为完成当前任务，需执行以下操作：" + reason });
				}

				let hasAttachment = false;
				if (toolCall !== undefined) {
					const command = toolCall.command;
					const argsRaw = toolCall.argsRaw;
					if (typeof command === "string" && command.length > 0) {
						doc.attachmentNote.push("1.执行命令原文");
						doc.attachments.push({ label: "附件1", content: command, mono: true });
						if (typeof argsRaw === "string" && argsRaw.trim() !== "") {
							doc.attachmentNote.push("2.工具调用参数（完整）");
							doc.attachments.push({ label: "附件2", content: formatToolArgs(argsRaw), mono: true });
						}
						hasAttachment = true;
					} else if (typeof argsRaw === "string" && argsRaw.trim() !== "") {
						doc.attachmentNote.push("1.工具调用参数（完整）");
						doc.attachments.push({ label: "附件1", content: formatToolArgs(argsRaw), mono: true });
						hasAttachment = true;
					}
				}
				if (autoReview && toolCall !== undefined) {
					// For an Auto review rejection the denied operation itself is the safety-critical
					// context, so surface the command in the body as well as in the attachments.
					if (typeof toolCall.command === "string" && toolCall.command.length > 0) {
						doc.body.push({ text: "拟执行操作：" + toolCall.command });
					} else if (typeof toolCall.argsRaw === "string" && toolCall.argsRaw.trim() !== "") {
						doc.body.push({ text: "拟执行操作参数见附件1。" });
					}
				}

				doc.body.push({ h1: "二、请示事项" });
				doc.body.push({ text: "现提请批准执行上述操作" + (hasAttachment ? "（详见附件）" : "") + "。" });
				doc.body.push({ text: "妥否，请批示。" });
				return doc;
			}

			if (kind === "plan-review" && input.review !== undefined) {
				doc.title = "关于请求批准工作计划的请示";
				doc.body.push({ h1: "一、有关情况" });
				doc.body.push({ text: "我办已拟定下一步工作计划，现将有关情况报告如下。" });
				doc.body.push({ h1: "二、拟办意见" });
				doc.body.push({ text: "计划方案详见附件1。" });
				doc.body.push({ h1: "三、请示事项" });
				doc.body.push({ text: "现提请审定上述拟办意见。" });
				doc.body.push({ text: "以上拟办意见，妥否，请批示。" });
				doc.attachmentNote.push("1.计划方案");
				doc.attachments.push({ label: "附件1", content: input.review.plan, markdown: true });
				return doc;
			}

			const questions = input.questions || [];
			const hasOptions = questions.some(function (q) { return (q.options || []).length > 0; });
			const qtype = questionTypeOf(questions);
			const topic = titleTopic(questions);
			if (topic === "") {
				doc.title = "关于当前任务有关事项的请示";
			} else if (qtype === "decision") {
				doc.title = "关于" + topic + "事项处理意见的请示";
			} else if (hasOptions) {
				doc.title = "关于确定" + topic + "的请示";
			} else if (qtype === "direction") {
				doc.title = "关于明确" + topic + "后续办理意见的请示";
			} else {
				doc.title = "关于" + topic + "有关事项的请示";
			}

			doc.body.push({ h1: "一、有关情况" });
			if (hasOptions) {
				doc.body.push({ text: "我办在办理当前任务过程中，就有关事项存在不同处理方式。鉴于该事项涉及后续任务执行，需提请主任审定。现将有关情况呈报如下：" });
			} else {
				doc.body.push({ text: "当前任务已推进至有关环节，后续办理方式尚需进一步明确。为避免擅作处置影响任务执行，现将有关情况呈报如下：" });
			}
			questions.forEach(function (q, i) {
				const text = situationText(q.question);
				if (text !== "") {
					doc.body.push({ text: (questions.length > 1 ? "（" + cnNum(i) + "）" : "") + text });
				}
			});

			doc.body.push({ h1: "二、拟办意见" });
			let schemeIndex = 0;
			if (hasOptions) {
				doc.body.push({ text: "经研究，现就上述事项提出以下办理方案：" });
				questions.forEach(function (q) {
					(q.options || []).forEach(function (option) {
						doc.body.push({ h2: schemeLine(option, schemeIndex) });
						schemeIndex += 1;
					});
				});
				doc.body.push({ text: "经综合研究，我办倾向于采用方案" + cnNum(tendencyIndex(questions)) + "。" });
			} else {
				doc.body.push({ text: "经研究，该事项我办现无既定方案，拟照领导批示意见办理。" });
			}

			doc.body.push({ h1: "三、请示事项" });
			doc.body.push({ text: hasOptions ? "现提请审定上述拟办意见。" : "现提请领导明示办理意见。" });
			doc.body.push({ text: "妥否，请批示。" });

			const detailQ = questions.find(function (q) { return q.detail !== undefined && q.detail !== null && String(q.detail).trim() !== ""; });
			if (detailQ !== undefined) {
				doc.attachmentNote.push("1.事项详情");
				doc.attachments.push({ label: "附件1", content: String(detailQ.detail), markdown: true });
			}
			let start = 0;
			questions.forEach(function (q, i) {
				const options = q.options || [];
				if (options.length > 0 || q.multiSelect === true) {
					doc.optionGroups.push({
						index: i,
						id: q.id,
						label: q.question,
						options: options,
						multi: q.multiSelect === true,
						schemeStart: start,
					});
					start += options.length;
				}
			});
			return doc;
		}

		// ── 归档（PDF）────────────────────────────────────────────────────
		function exportPaper(paperRef, doc, setError, t) {
			try {
				const paper = paperRef.current;
				if (!paper) {
					setError(t("error.noPaper"));
					return;
				}
				if (typeof window === "undefined" || typeof window.open !== "function") {
					setError(t("error.popup"));
					return;
				}
				const clone = paper.cloneNode(true);
				if (doc.optionGroups && doc.optionGroups.length > 0 && typeof document !== "undefined") {
					const extra = document.createElement("div");
					extra.setAttribute("data-solicit-print-options", "");
					doc.optionGroups.forEach(function (group, gi) {
						const p = document.createElement("p");
						p.style.cssText = "margin:10px 0 0;text-indent:2em;font-size:15px;line-height:1.9";
						p.textContent = "领导批示（" + cnNum(gi) + "）：" + group.options.map(function (option, oi) {
							return pizhuOf(option, group.schemeStart + oi);
						}).join("；") + "。";
						extra.appendChild(p);
					});
					clone.appendChild(extra);
				}
				const w = window.open("", "_blank");
				if (!w || !w.document) {
					setError(t("error.popup"));
					return;
				}
				const printTitle = doc.serialText + "（" + doc.sessionLabel + "）";
				const safeTitle = String(printTitle).replace(/</g, "&lt;").replace(/>/g, "&gt;");
				w.document.write(
					"<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>" + safeTitle + "</title><style>" + PRINT_CSS + fontFacesCss() + "</style></head><body>"
					+ clone.outerHTML
					+ "<script>window.addEventListener('load',function(){var done=false;function go(){if(done)return;done=true;setTimeout(function(){window.print()},150)};if(document.fonts&&document.fonts.ready){Promise.race([document.fonts.ready,new Promise(function(r){setTimeout(r,2500)})]).then(go,go)}else{setTimeout(go,250)}});<\/script></body></html>"
				);
				w.document.title = printTitle;
				w.document.close();
			} catch (cause) {
				setError(msgOf(cause));
			}
		}

		// ── 模型/会话信息（全部走插槽标准 props）──────────────────────────
		function useSigner(props, cfg) {
			let modelId;
			if (typeof props.useProjection === "function") {
				modelId = props.useProjection("modelSelection", function (projection) {
					try {
						if (!projection || typeof projection !== "object") return undefined;
						const selection = projection.next !== undefined && projection.next !== null ? projection.next : projection.lastUsed;
						return selection && typeof selection.model === "string" ? selection.model : undefined;
					} catch (e) {
						return undefined;
					}
				});
			}
			if (typeof modelId === "string" && modelId !== "") return prettifyModel(modelId);
			return cfg.signer;
		}
		function useSessionLabel(props, sessionId) {
			let title;
			if (typeof props.useSessions === "function" && sessionId !== undefined && sessionId !== null) {
				title = props.useSessions(function (state) {
					try {
						const row = state && state.byId ? state.byId[sessionId] : undefined;
						if (!row) return undefined;
						if (typeof row.title === "string" && row.title !== "") return row.title;
						if (typeof row.displayTitle === "string" && row.displayTitle !== "") return row.displayTitle;
					} catch (e) {
						return undefined;
					}
					return undefined;
				});
			}
			if (typeof title === "string" && title.trim() !== "") {
				const cleaned = sanitizeLabel(title);
				if (cleaned !== "") return cleaned;
			}
			const short = sanitizeLabel(String(sessionId === undefined || sessionId === null ? "" : sessionId).replace(/^session-/, "").slice(0, 8));
			return short !== "" ? short : "会话";
		}
		function useApprovalToolCall(props, callId) {
			if (typeof props.useChat !== "function") return undefined;
			return props.useChat(function (snapshot) {
				try {
					if (callId === undefined || callId === null) return undefined;
					if (!snapshot || !snapshot.nodes) return undefined;
					for (const node of snapshot.nodes.values()) {
						if (!node || node.kind !== "tool-call") continue;
						const root = node.data && node.data.root;
						if (!root || root.callId !== callId || ("kind" in root) || root.phase !== "start") continue;
						let args;
						if (typeof root.argsRaw === "string") {
							try { args = JSON.parse(root.argsRaw); } catch (e) { args = undefined; }
						}
						const commandValue = args && typeof args === "object"
							? (root.name === "terminal_send" ? args.text : args.command)
							: undefined;
						return {
							found: true,
							name: typeof root.name === "string" ? root.name : undefined,
							argsRaw: typeof root.argsRaw === "string" ? root.argsRaw : undefined,
							command: typeof commandValue === "string" && commandValue.length > 0 ? commandValue : undefined,
						};
					}
				} catch (e) {
					return undefined;
				}
				return undefined;
			}, function (left, right) {
				if (left === right) return true;
				if (!left || !right) return false;
				return left.found === right.found && left.name === right.name
					&& left.argsRaw === right.argsRaw && left.command === right.command;
			});
		}

		// ── 草案缓存（同一待决交互重挂载/切会话时不丢批示）──────────────
		const draftStore = new Map();
		function initialDrafts(key, questions) {
			const saved = draftStore.get(key);
			if (Array.isArray(saved) && saved.length === questions.length) {
				return saved.map(function (d) {
					return {
						selected: d && Array.isArray(d.selected) ? d.selected.slice() : [],
						custom: d && typeof d.custom === "string" ? d.custom : "",
					};
				});
			}
			return questions.map(function (question) {
				return { selected: recommendedSelection(question), custom: "" };
			});
		}
		function storeDrafts(key, drafts) {
			draftStore.set(key, drafts);
			if (draftStore.size > 100) {
				const first = draftStore.keys().next().value;
				draftStore.delete(first);
			}
		}

		// ── 小部件 ────────────────────────────────────────────────────────
		function Seal(props) {
			const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
			const pathId = "sol-seal-path-" + id;
			return h("svg", {
				viewBox: "0 0 100 100",
				className: "sol-seal",
				"aria-hidden": true,
				children: [
					h("circle", { key: "o", cx: 50, cy: 50, r: 48, fill: "none", stroke: "#c8102e", strokeWidth: 2.5 }),
					h("circle", { key: "i", cx: 50, cy: 50, r: 45, fill: "none", stroke: "#c8102e", strokeWidth: 0.8 }),
					h("defs", { key: "d" }, h("path", { id: pathId, d: "M 50,83 a 33,33 0 1,1 0,-66 a 33,33 0 1,1 0,66" })),
					h("text", { key: "t", className: "sol-seal-text" }, h("textPath", { href: "#" + pathId, startOffset: "2%" }, props.org)),
					h("text", { key: "s", x: 50, y: 50, textAnchor: "middle", dominantBaseline: "central", className: "sol-seal-star" }, "★"),
				],
			});
		}
		function DocumentPaper(props) {
			const doc = props.doc;
			const bodyBlocks = doc.body.map(function (block, i) {
				return h("p", {
					key: i,
					className: block.h1 !== undefined ? "sol-h1"
						: block.h2 !== undefined ? "sol-h2"
							: undefined,
				}, block.h1 !== undefined ? block.h1 : block.h2 !== undefined ? block.h2 : block.text);
			});
			const attachmentBlocks = doc.attachments.map(function (att, i) {
				return h("div", { className: "sol-attblock", key: "att" + i },
					h("div", { className: "sol-atttitle" }, att.label),
					h("div", { className: att.mono === true ? "sol-attmono" : "sol-attcontent" }, att.content)
				);
			});
			const zoom = typeof props.zoom === "number" && Number.isFinite(props.zoom) ? props.zoom : 100;
			return h("div", { className: "sol-paper", ref: props.paperRef },
				h("div", { className: "sol-sheet", style: { "--sol-zoom": String(zoom / 100) } },
				h("div", { className: "sol-headnum" }, "份号 " + doc.headnum),
				doc.urgency ? h("div", { className: "sol-urgency" }, "特急") : null,
				h("div", { className: "sol-orgflag" }, doc.org, h("span", { className: "sol-orgflag-file" }, "文件")),
				h("div", { className: "sol-docno-row" },
					h("span", { className: "sol-docno" }, doc.serialText),
					h("span", null,
						h("span", { className: "sol-signer-label" }, "签发人："),
						h("span", { className: "sol-signer-name" }, doc.signer)
					)
				),
				h("div", { className: "sol-redline" }),
				h("div", { className: "sol-title" }, doc.title),
				h("div", { className: "sol-addressee" }, doc.addressee + "："),
				h("div", { className: "sol-body" }, bodyBlocks),
				doc.attachmentNote.length > 0 ? h("div", { className: "sol-attnote" }, "附件：" + doc.attachmentNote.join("  ")) : null,
				h("div", { className: "sol-sign" },
					h("div", { className: "sol-sign-col" },
						h("div", { className: "sol-sign-name" }, doc.org),
						h("div", { className: "sol-sign-date" }, doc.dateText),
						h(Seal, { org: doc.org })
					)
				),
				h("div", { className: "sol-notes" },
					h("div", { className: "sol-notes-line-thick" }),
					h("div", { className: "sol-copy" }, "抄送：" + doc.copyTo + "。"),
					h("div", { className: "sol-print" },
						h("span", null, doc.org),
						h("span", null, doc.dateText + "印发")
					),
					h("div", { className: "sol-notes-line-thick" })
				),
				h("div", { className: "sol-pageno" }, "— 1 —"),
				attachmentBlocks
			));
		}
		function GrowingTextarea(props) {
			const ref = useRef(null);
			const value = props.value;
			useLayoutEffect(function () {
				const el = ref.current;
				if (!el) return;
				el.style.height = "auto";
				const next = Math.min(el.scrollHeight || 0, 180);
				el.style.height = (next > 0 ? next : 44) + "px";
			}, [value]);
			const rest = {};
			for (const k in props) {
				if (k === "onValueChange" || k === "value" || k === "ref") continue;
				rest[k] = props[k];
			}
			rest.ref = ref;
			rest.value = value;
			rest.rows = props.rows || 2;
			rest.onChange = function (event) { props.onValueChange(event.target.value); };
			return h("textarea", rest);
		}
		// ── 审批类接管 ────────────────────────────────────────────────────
		function ApprovalTakeover(props) {
			const approval = props.matched;
			const t = typeof props.t === "function" ? props.t : function (k) { return (DICTS.zh && DICTS.zh[k]) || k; };
			const cfg = useMemo(loadConfig, []);
			const serial = useSerial(approval.key, cfg);
			const label = useSessionLabel(props, approval.sessionId || props.sessionId);
			const signer = useSigner(props, cfg);
			const toolCall = useApprovalToolCall(props, approval.callId);
			const [zoom, setZoom, stepZoom] = useZoom();
			const [busy, setBusy] = useState(false);
			const [error, setError] = useState(null);
			const alive = useRef(true);
			const paperRef = useRef(null);
			const cardRef = useRef(null);
			useCardWheelZoom(cardRef, stepZoom);
			useEffect(function () {
				alive.current = true;
				return function () { alive.current = false; };
			}, []);

			const reason = approval.displayReason !== undefined && typeof props.resolveReason === "function"
				? props.resolveReason(approval.displayReason)
				: approval.reason;
			const doc = useMemo(function () {
				return buildDocument({
					kind: "approval", cfg: cfg, serial: serial, signer: signer, label: label,
					dateText: dateText(), toolName: approval.toolName, reason: reason,
					rawReason: approval.reason, toolCall: toolCall,
				});
			}, [approval.key, cfg, serial, signer, label, reason, approval.reason, toolCall]);

			const canAnswer = approval.answerable !== false;
			function send(decision) {
				if (busy || !canAnswer) return;
				setBusy(true);
				setError(null);
				let promise;
				try {
					promise = approval.answer(decision);
				} catch (cause) {
					setBusy(false);
					setError(msgOf(cause));
					return;
				}
				Promise.resolve(promise).catch(function (cause) {
					if (!alive.current) return;
					setBusy(false);
					setError(msgOf(cause));
				});
			}
			function onKeyDown(event) {
				if (event.defaultPrevented) return;
				if (zoomKeyEvent(event, stepZoom, setZoom)) { event.stopPropagation(); return; }
				if (!event.currentTarget || !event.currentTarget.contains(document.activeElement)) return;
				const target = event.target;
				if (target && target.closest && target.closest("input, textarea, select, [contenteditable=\"true\"], [contenteditable=\"\"]") !== null) return;
				if (event.key !== "Enter" && event.key !== "Escape") return;
				if (event.key === "Enter" && target && target.closest && target.closest("button, a[href], [role=\"button\"]") !== null) return;
				if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
				if (event.repeat) return;
				if (event.nativeEvent && event.nativeEvent.isComposing) return;
				if (event.keyCode === 229) return;
				event.preventDefault();
				event.stopPropagation();
				send(event.key === "Enter" ? "allowed-once" : "rejected");
			}

			return h("div", { className: "sol-root", onKeyDown: onKeyDown },
				h("div", { className: "sol-card", "data-solicit-key": approval.key, ref: cardRef },
					h(DocumentPaper, { doc: doc, paperRef: paperRef, zoom: zoom }),
					h("div", { className: "sol-bar" },
						h("div", { className: "sol-bar-head" },
							h("span", { className: "sol-bar-label" }, t("reply.label")),
							error !== null ? h("span", { className: "sol-error", role: "alert" }, error) : null,
							h("span", { className: "sol-bar-spacer" }),
							h("button", {
								type: "button", className: "sol-btn sol-btn-ghost", disabled: busy,
								onClick: function () { exportPaper(paperRef, doc, setError, t); },
							}, t("export")),
							h("button", {
								type: "button", className: "sol-btn", disabled: busy || !canAnswer,
								onClick: function () { send("rejected"); },
							}, t("approval.reject")),
							h("button", {
								type: "button", className: "sol-btn sol-btn-primary", disabled: busy || !canAnswer,
								onClick: function () { send("allowed-once"); },
							}, t("approval.approve"))
						)
					)
				)
			);
		}

		// ── 提问类接管 ────────────────────────────────────────────────────
		function QuestionTakeover(props) {
			const pending = props.matched;
			const t = typeof props.t === "function" ? props.t : function (k) { return (DICTS.zh && DICTS.zh[k]) || k; };
			const questions = Array.isArray(pending.questions) ? pending.questions : [];
			const cfg = useMemo(loadConfig, []);
			const serial = useSerial(pending.key, cfg);
			const label = useSessionLabel(props, pending.sessionId || props.sessionId);
			const signer = useSigner(props, cfg);
			const review = useMemo(function () { return planReviewOf(questions); }, [questions]);
			const kind = review !== undefined ? "plan-review" : "question";
			const [zoom, setZoom, stepZoom] = useZoom();
			const [drafts, setDrafts] = useState(function () { return initialDrafts(pending.key, questions); });
			const draftsRef = useRef(drafts);
			draftsRef.current = drafts;
			const [busy, setBusy] = useState(false);
			const [error, setError] = useState(null);
			const alive = useRef(true);
			const paperRef = useRef(null);
			const cardRef = useRef(null);
			const composingRef = useRef(false);
			const compositionEndedRef = useRef(false);
			useCardWheelZoom(cardRef, stepZoom);
			useEffect(function () {
				alive.current = true;
				return function () { alive.current = false; };
			}, []);
			useEffect(function () { storeDrafts(pending.key, drafts); }, [pending.key, drafts]);

			const doc = useMemo(function () {
				return buildDocument({
					kind: kind, cfg: cfg, serial: serial, signer: signer, label: label,
					dateText: dateText(), questions: questions, review: review,
				});
			}, [kind, cfg, serial, signer, label, questions, review]);

			function snapshotOf() {
				try {
					return typeof pending.getSnapshot === "function" ? pending.getSnapshot() : undefined;
				} catch (e) {
					return undefined;
				}
			}
			function sendAnswer(answer) {
				if (busy) return;
				const channel = snapshotOf() !== undefined ? snapshotOf().channel : undefined;
				setBusy(true);
				setError(null);
				let promise;
				try {
					promise = pending.answer(answer);
				} catch (cause) {
					setBusy(false);
					setError(msgOf(cause));
					return;
				}
				Promise.resolve(promise).then(function () {
					if (channel === "rpc") return pending.dismiss().catch(function () {});
				}).catch(function (cause) {
					if (!alive.current) return;
					setBusy(false);
					setError(msgOf(cause));
				});
			}
			function submitAnswers() {
				if (busy) return;
				const current = draftsRef.current;
				const answers = questions.map(function (q, i) {
					const d = current[i] || { selected: [], custom: "" };
					const custom = String(d.custom === undefined || d.custom === null ? "" : d.custom).trim();
					const selected = custom === "" || q.multiSelect === true
						? (d.selected || []).map(function (l) { return submittedLabel(q, l); })
						: [];
					return Object.assign(
						{ id: q.id, selected: selected },
						custom === "" ? {} : { custom: custom }
					);
				});
				sendAnswer({ answers: answers });
			}
			function decide(planLabel) {
				if (busy) return;
				const q = questions[0];
				sendAnswer({ answers: [{ id: q.id, selected: [planLabel] }] });
			}
			function dismiss() {
				if (busy) return;
				setBusy(true);
				setError(null);
				let promise;
				try {
					promise = pending.dismiss();
				} catch (cause) {
					setBusy(false);
					setError(msgOf(cause));
					return;
				}
				Promise.resolve(promise).catch(function (cause) {
					if (!alive.current) return;
					setBusy(false);
					setError(msgOf(cause));
				});
			}
			function onRootKeyDown(event) {
				if (zoomKeyEvent(event, stepZoom, setZoom)) event.stopPropagation();
			}
			function choose(index, question, optionLabel) {
				setDrafts(function (current) {
					return current.map(function (d, i) {
						if (i !== index) return d;
						if (question.multiSelect === true) {
							const selected = d.selected.includes(optionLabel)
								? d.selected.filter(function (x) { return x !== optionLabel; })
								: d.selected.concat([optionLabel]);
							return Object.assign({}, d, { selected: selected });
						}
						return Object.assign({}, d, { selected: [optionLabel], custom: "" });
					});
				});
				setError(null);
			}
			function setCustom(index, question, value) {
				setDrafts(function (current) {
					return current.map(function (d, i) {
						if (i !== index) return d;
						return Object.assign({}, d, {
							selected: question.multiSelect === true ? d.selected : [],
							custom: value,
						});
					});
				});
				setError(null);
			}
			function onTextareaKeyDown(event) {
				if (event.key !== "Enter" || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
				if (event.nativeEvent && event.nativeEvent.isComposing) return;
				if (event.keyCode === 229) return;
				if (composingRef.current || compositionEndedRef.current) return;
				event.preventDefault();
				submitAnswers();
			}
			function onCompositionStart() { composingRef.current = true; }
			function onCompositionEnd() { composingRef.current = false; compositionEndedRef.current = true; }
			function onKeyUp() { if (compositionEndedRef.current) compositionEndedRef.current = false; }

			const groupsByQuestion = new Map();
			doc.optionGroups.forEach(function (group) { groupsByQuestion.set(group.index, group); });

			function renderChips(i, question) {
				const group = groupsByQuestion.get(i);
				if (!group) return null;
				const current = drafts[i] || { selected: [] };
				return h("div", { className: "sol-chips" },
					group.options.map(function (option, oi) {
						const selected = current.selected.indexOf(option.label) !== -1;
						return h("button", {
							key: option.label + ":" + oi,
							type: "button",
							className: "sol-chip" + (selected ? " sol-chip-selected" : ""),
							disabled: busy,
							title: option.description,
							"aria-pressed": selected,
							onClick: function (event) {
								choose(i, question, option.label);
								const block = event.currentTarget && event.currentTarget.closest ? event.currentTarget.closest(".sol-qblock") : null;
								const textarea = block ? block.querySelector("textarea") : null;
								if (textarea) textarea.focus();
							},
						}, pizhuOf(option, group.schemeStart + oi));
					})
				);
			}
			function renderBlocks() {
				return questions.map(function (question, i) {
					const current = drafts[i] || { selected: [], custom: "" };
					return h("div", { className: "sol-qblock", key: question.id !== undefined ? String(question.id) + ":" + i : "q" + i },
						questions.length > 1
							? h("div", { className: "sol-qhead" }, t("question.block").replace("{n}", String(i + 1)))
							: null,
						renderChips(i, question),
						h(GrowingTextarea, {
							className: "sol-custom",
							value: current.custom || "",
							placeholder: t("question.customPlaceholder"),
							"aria-label": t("question.customPlaceholder"),
							disabled: busy,
							autoFocus: i === 0,
							onValueChange: function (value) { setCustom(i, question, value); },
							onKeyDown: onTextareaKeyDown,
							onKeyUp: onKeyUp,
							onCompositionStart: onCompositionStart,
							onCompositionEnd: onCompositionEnd,
						})
					);
				});
			}

			let footer;
			if (review !== undefined) {
				footer = h("div", { className: "sol-bar" },
					h("div", { className: "sol-bar-head" },
						h("span", { className: "sol-bar-label" }, t("reply.label")),
						error !== null ? h("span", { className: "sol-error", role: "alert" }, error) : null,
						h("span", { className: "sol-bar-spacer" }),
						h("button", {
							type: "button", className: "sol-btn sol-btn-ghost", disabled: busy,
							onClick: function () { exportPaper(paperRef, doc, setError, t); },
						}, t("export")),
						h("button", {
							type: "button", className: "sol-btn sol-btn-ghost", disabled: busy,
							onClick: dismiss,
						}, t("plan.discuss")),
						review.decline !== undefined ? h("button", {
							type: "button", className: "sol-btn", disabled: busy,
							onClick: function () { decide(review.decline.label); },
						}, t("plan.decline")) : null,
						h("button", {
							type: "button", className: "sol-btn sol-btn-primary", disabled: busy,
							onClick: function () { decide(review.approve.label); },
						}, t("plan.approve"))
					)
				);
			} else {
				footer = h("div", { className: "sol-bar" },
					h("div", { className: "sol-bar-head" },
						h("span", { className: "sol-bar-label" }, t("question.options")),
						error !== null ? h("span", { className: "sol-error", role: "alert" }, error) : null,
						h("span", { className: "sol-bar-spacer" }),
						h("button", {
							type: "button", className: "sol-btn sol-btn-ghost", disabled: busy,
							onClick: function () { exportPaper(paperRef, doc, setError, t); },
						}, t("export"))
					),
					renderBlocks(),
					h("div", { className: "sol-bar-actions" },
						h("span", { className: "sol-hint" }, t("question.hint")),
						h("span", { className: "sol-bar-spacer" }),
						h("button", {
							type: "button", className: "sol-btn sol-btn-ghost", disabled: busy,
							onClick: dismiss,
						}, t("question.cancel")),
						h("button", {
							type: "button", className: "sol-btn sol-btn-primary", disabled: busy,
							onClick: submitAnswers,
						}, t("question.submit"))
					)
				);
			}

			return h("div", { className: "sol-root", onKeyDown: onRootKeyDown },
				h("div", { className: "sol-card", "data-solicit-key": pending.key, ref: cardRef },
					h(DocumentPaper, { doc: doc, paperRef: paperRef, zoom: zoom }),
					footer
				)
			);
		}

		// ── 入口组件与链式选择 ────────────────────────────────────────────
		function SolicitationPanel(props) {
			const matched = props.matched;
			if (!matched || typeof matched !== "object") return null;
			if (matched.kind === "approval") {
				return h(ApprovalTakeover, Object.assign({ key: matched.key }, props));
			}
			if (matched.kind === "question" || matched.kind === "plan-review") {
				return h(QuestionTakeover, Object.assign({ key: matched.key }, props));
			}
			return null;
		}

		function selectSolicit(owner) {
			try {
				const pending = owner && owner.pendingInteraction;
				if (!pending || typeof pending !== "object") return null;
				if (pending.kind === "approval") {
					if (typeof pending.answer !== "function") return null;
					return pending;
				}
				if (pending.kind === "question" || pending.kind === "plan-review") {
					if (!Array.isArray(pending.questions)) return null;
					if (pending.review !== undefined) return null;
					if (typeof pending.answer !== "function" || typeof pending.dismiss !== "function") return null;
					let snap;
					try {
						snap = typeof pending.getSnapshot === "function" ? pending.getSnapshot() : undefined;
					} catch (e) {
						snap = undefined;
					}
					if (snap) {
						if (snap.closed) return null;
						if (snap.state !== undefined && snap.state !== "open") return null;
						if (snap.countdown !== undefined) return null;
						if (snap.channel === "none") return null;
					}
					return pending;
				}
			} catch (e) {
				return null;
			}
			return null;
		}

		// ── 词典 ──────────────────────────────────────────────────────────
		const zh = {
			"reply.label": "批示意见",
			"approval.approve": "原则同意",
			"approval.reject": "不予批准",
			"question.submit": "请妥办",
			"question.cancel": "不予批示",
			"question.options": "领导批示",
			"question.customPlaceholder": "请在此批示（可留空）",
			"question.hint": "Enter 呈报 · Shift+Enter 换行",
			"question.block": "第 {n} 项",
			"plan.approve": "原则同意",
			"plan.decline": "不予批准",
			"plan.discuss": "返回讨论",
			"export": "存档（PDF）",
			"error.noPaper": "未找到公文页面",
			"error.popup": "浏览器拦截了打印窗口，请允许本站弹窗后重试",
		};
		const en = {
			"reply.label": "Instruction",
			"approval.approve": "Approve",
			"approval.reject": "Disapprove",
			"question.submit": "Submit",
			"question.cancel": "Decline",
			"question.options": "Instruction",
			"question.customPlaceholder": "Type instructions here (optional)",
			"question.hint": "Enter to submit · Shift+Enter for a new line",
			"question.block": "Item {n}",
			"plan.approve": "Approve",
			"plan.decline": "Disapprove",
			"plan.discuss": "Back to discussion",
			"export": "Archive (PDF)",
			"error.noPaper": "Document page not found",
			"error.popup": "The print window was blocked. Allow pop-ups and try again.",
		};
		const DICTS = { zh: zh, en: en };

		// ── 插件主体 ──────────────────────────────────────────────────────
		function apply(ctx) {
			ctx.effect(function () {
				if (typeof document === "undefined") return function () {};
				const tag = document.createElement("style");
				tag.dataset.plugin = "dsh-solicit";
				tag.dataset.pluginCss = "dsh-solicit/style";
				tag.textContent = CSS + fontFacesCss();
				document.head.appendChild(tag);
				return function () { tag.remove(); };
			}, "dsh-solicit: styles");
			ctx.effect(function () {
				return ctx.locale.register(NS, { zh: zh, en: en, ja: en, es: en, fr: en, de: en, ru: en, pt: en });
			}, "dsh-solicit: dictionaries");
			ctx.slots.inject("conversation.composer", function () {
				return ctx.slots.register({
					name: "conversation.composer",
					priority: -0.5,
					select: selectSolicit,
					locale: NS,
					inject: function () {
						return {
							resolveReason: function (reason) { return ctx.locale.resolveText(reason); },
						};
					},
				}, SolicitationPanel);
			});
		}

		return {
			inject: ["slots", "locale"],
			apply: apply,
		};
	},
});
