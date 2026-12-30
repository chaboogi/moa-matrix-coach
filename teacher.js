/* 교사 화면 — Figma 2-C (P1 · P2 · P2-B · P3 · T01 · T02 · T03) */
"use strict";

const DEMO_CODE = "4271";
const STATUS = { focus:["집중","var(--blue)"], fun:["흥미","var(--yellow)"], conf:["혼란","var(--orange)"], frus:["좌절","var(--red)"], idle:["멈춤","var(--grey)"] };
const SHORT = ["표현","곱셈","대응","판단","긴급","경우별","시뮬","재설계"];
const USAGE_OPTS = ["사용","풀이를 낸 뒤 사용","사용 안 함"];
const ICON_T = {
  tablet:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/></svg>',
  bell:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
  chev:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>',
};
function svgIcon(n){ const s = h("span", {"aria-hidden":"true", style:"display:inline-flex"}); s.innerHTML = ICON_T[n]; return s; }
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function logoBtn(){ return h("button", {class:"logo", "aria-label":"처음 화면으로", onclick:() => { S.role = null; render(); }}, h("img", {src:"logo.png", alt:"모아 AI 수학 데이터 분석 코치"})); }

/* ---------- 상태 계산 ---------- */
function gStatus(g){
  const idle = now() - g.lastActive > 5 * 60000;
  if (g.wrong >= 3) return "frus";
  if (g.wrong >= 1) return "conf";
  if (g.lastOkAt && now() - g.lastOkAt < 3 * 60000) return "fun";
  if (idle) return "idle";
  return "focus";
}
function groupState(g){
  const idle = now() - g.lastActive > 5 * 60000;
  const req = g.helpAt && now() - g.helpAt < 10 * 60000 && !(S.ack?.[g.name] >= g.helpAt);
  const need = !req && (g.wrong >= 3 || (idle && g.done.size < 8));
  const coined = new Set((S.coinsByGroup[g.name] || []).map(c => c.stage));
  const pending = [...g.done].filter(s => !coined.has(s));
  return {status:gStatus(g), req, need, pending};
}
const groupsList = () => Object.values(S.groups).sort((a, b) => (a.no - b.no) || a.name.localeCompare(b.name, "ko"));
const stageTitle = id => SCREEN_DEFAULTS.find(s => s.id === id)?.title || id;
const stageGroup = id => SCREEN_DEFAULTS.find(s => s.id === id)?.group || "";

/* ---------- 공통 헤더 ---------- */
function teacherHeader(){
  const reqs = groupsList().filter(g => groupState(g).req).length;
  return h("header", {class:"th"}, logoBtn(),
    h("span", {class:"pillsel"}, "1학년 3반 · 공통수학1", svgIcon("chev")),
    h("span", {class:"sp"}),
    h("button", {class:"tbtn", onclick:() => { S.role = "student"; S.view = S.group ? "stage" : "join"; render(); }}, svgIcon("tablet"), "학생 화면"),
    h("button", {class:"bell", "aria-label":`알림 ${reqs}개`, onclick:() => { if (S.code) { S.view = "dash"; S.tTab = "groups"; render(); } }}, svgIcon("bell"), reqs ? h("b", null, String(reqs)) : null),
    h("div", {class:"who"}, h("span", {class:"av"}, "김"), h("div", {class:"txt"}, h("div", {class:"nm"}, "김모아 선생님"), h("div", {class:"sub"}, "모아고등학교 · 교사"))));
}
function teacherView(){
  let body;
  if (S.view === "dash") body = S.tTab === "stats" ? statsView() : S.tTab === "detail" ? detailView() : dashView();
  else body = S.tStep === 1 ? prep1() : S.tStep === 2 ? prep2() : S.tStep === 21 ? prepPreview() : prep3();
  return h("div", {class:"app"}, teacherHeader(), h("main", {class:"tmain"}, body), S.modal ? modalView() : null, S.bigCode ? bigCodeView() : null);
}
function prepTabs(actions){
  const L = ["수업 정보 입력", "시나리오 검토·확정", "접속 코드"]; const cur = S.tStep === 21 ? 2 : S.tStep;
  return h("div", {class:"ttop"}, h("nav", {class:"ttabs", "aria-label":"수업 준비 단계"}, L.map((t, i) => h("button", {"aria-current":String(cur === i + 1),
      onclick:() => { if (i + 1 === 3 && !S.code) return; S.tStep = i + 1; render(); }}, `${i+1}  ${t}`))), actions);
}
function oseg(opts, val, on, labels){ return h("div", {class:"oseg", role:"group"}, opts.map((o, i) => h("button", {type:"button", "aria-pressed":String(o === val), onclick:() => on(o)}, labels ? labels[i] : o))); }
function tselect(id, opts, val, on, attrs = {}){ return h("select", {id, class:"tsel", ...attrs, onchange:e => on(e.target.value)}, opts.map(o => h("option", {value:o, selected:o === val}, o))); }

/* ---------- P1 수업 정보 입력 ---------- */
function prep1(){
  const d = S.draft, info = d.info, c = d.coach; c.usage ||= {a:"풀이를 낸 뒤 사용", b:"풀이를 낸 뒤 사용", c:"사용 안 함", d:"사용"};
  const set = (o, k) => v => { o[k] = v; saveDraft(); render(); };
  const usageRow = (tag, name, key) => h("div", {class:"usage"}, h("span", {class:"tag"}, tag), h("span", null, name),
    key ? tselect("u-" + key, USAGE_OPTS, c.usage[key], v => { c.usage[key] = v; saveDraft(); render(); }, {"aria-label":name + " AI 코치 사용"}) : h("span", {class:"fixed"}, "항상 사용 안 함"));
  return h("div", {class:"col", style:"gap:14px"},
    prepTabs([h("button", {class:"tbtn2", onclick:() => { saveDraft(); S.savedAt = now(); render(); }}, S.savedAt && now() - S.savedAt < 4000 ? "저장했어요" : "임시 저장"),
      h("button", {class:"tbtn2 y", onclick:genGBS, disabled:S.gbsBusy}, S.gbsBusy ? "만드는 중…" : "시나리오 만들기")]),
    S.gbsErr ? h("div", {class:"warnline"}, S.gbsErr) : null,
    h("div", {class:"tg2"},
      h("section", {class:"tcard"}, h("h3", null, "수업 정보"),
        h("div", {class:"frow"}, h("span", {class:"lb"}, "학교급"), oseg(["초등학교","중학교","고등학교"], info.school, set(info, "school"))),
        h("div", {class:"frow"}, h("span", {class:"lb"}, "학년"), oseg(["1","2","3"], info.grade, set(info, "grade"), ["1학년","2학년","3학년"])),
        h("div", {class:"frow"}, h("span", {class:"lb"}, "난이도"), oseg(["상","중","하"], info.level, set(info, "level"))),
        h("div", {class:"frow"}, h("label", {for:"p-sub"}, "교과목"), tselect("p-sub", ["공통수학1","공통수학2","수학Ⅰ","수학Ⅱ"], info.subject, set(info, "subject"))),
        h("div", {class:"frow"}, h("label", {for:"p-u1"}, "대단원"), tselect("p-u1", ["Ⅰ. 다항식","Ⅱ. 방정식과 부등식","Ⅲ. 행렬","Ⅳ. 경우의 수"], info.unit1, set(info, "unit1"))),
        h("div", {class:"frow"}, h("label", {for:"p-u2"}, "중단원"), tselect("p-u2", ["1. 행렬의 연산","2. 행렬의 활용"], info.unit2, set(info, "unit2"))),
        h("div", {class:"frow"}, h("label", {for:"p-u3"}, "소단원"), tselect("p-u3", ["행렬의 뜻","행렬의 덧셈과 뺄셈","행렬의 실수배","행렬의 곱셈"], info.unit3, set(info, "unit3"))),
        h("div", {class:"frow top"}, h("label", {class:"lb", for:"p-goal"}, "학습 목표"), h("textarea", {id:"p-goal", class:"tinp", oninput:e => { info.goal = e.target.value; saveDraft(); }}, info.goal)),
        h("div", {class:"frow"}, h("span", {class:"lb"}, "교과서"), h("div", {class:"filebox"},
          h("div", {class:"f"}, h("b", null, info.pdf || "공통수학1_3단원_행렬.pdf"), h("span", {class:"tiny muted"}, "수업 설계에만 참조하며 공유하지 않음")),
          h("label", {class:"tbtn2 o", style:"cursor:pointer"}, "파일 변경", h("input", {type:"file", accept:"application/pdf", hidden:true, onchange:e => { info.pdf = e.target.files[0]?.name || info.pdf; saveDraft(); render(); }}))))),
      h("section", {class:"tcard", style:"gap:10px"}, h("h3", null, "AI 코치 설정"),
        h("div", {class:"lbl2"}, "활동별 AI 코치 사용"),
        h("div", null,
          usageRow("탐구 1", "행렬로 나타내기, 행렬의 곱셈", "a"), usageRow("탐구 1", "추천 판단하기", "b"),
          usageRow("탐구 2", "결과 예상하기", "c"), usageRow("탐구 2", "예시 행렬 계산하기", "d"),
          usageRow("탐구 2", "판단 근거 쓰기", null), usageRow("정리", "성찰문 쓰기 (KWL)", null)),
        h("div", {class:"lbl2"}, "선생님을 부르기 전 힌트"), oseg([1,2,3], c.hints, set(c, "hints"), ["1단계","2단계","3단계"]),
        h("div", {class:"lbl2"}, "말투"), oseg(["친근한 반말","차분한 존댓말","짧고 간단하게"], c.tone, set(c, "tone")),
        h("label", {class:"lbl2", for:"p-extra"}, "추가 지시 (선택)"), h("input", {id:"p-extra", class:"tinp", value:c.extra, oninput:e => { c.extra = e.target.value; saveDraft(); }}),
        h("div", {class:"note"}, "정답 제공, 개인정보 요청, 수업과 무관한 대화는 설정과 관계없이 제한됩니다."))));
}

/* ---------- P2 시나리오 검토·확정 ---------- */
const FLOW_COLORS = ["var(--line2)","var(--blue)","var(--yellow)","#3B8291","var(--orange)","var(--red)"];
const CHECKS = [["내용이 사실과 맞는가","수치, 용어, 성취기준"],["편견을 담고 있지 않은가","특정 집단에 대한 표현"],["가상의 값임을 안내했는가","반별 선호도와 평가 점수"],["자료의 출처를 밝혔는가","글, 이미지, 교과서 인용"]];
function prep2(){
  const g = S.draft.gbs, i = S.draft.info; S.draft.checks ||= [false, false, false, false];
  const rows = [["임무","mission"],["커버 스토리","cover"],["역할","role"],["운영 활동","ops"],["학습 자원","resources"],["피드백","feedback"]];
  const total = g.flow.reduce((t, f) => t + f.min, 0); const nChk = S.draft.checks.filter(Boolean).length;
  return h("div", {class:"col", style:"gap:14px"},
    prepTabs([h("button", {class:"tbtn2", onclick:() => { S.tStep = 1; render(); }}, "다시 만들기"), h("button", {class:"tbtn2 y", onclick:confirmScenario}, "시나리오 확정")]),
    S.gbsErr ? h("div", {class:"warnline"}, S.gbsErr) : null,
    h("div", {class:"tg-wide"},
      h("section", {class:"tcard"},
        h("div", null, h("h3", null, g.title), h("div", {class:"tiny muted", style:"margin-top:4px"}, `AI가 작성한 초안 · ${i.school} ${i.grade}학년 ${i.subject} · ${i.unit3}`)),
        h("table", {class:"ttab"}, h("thead", null, h("tr", null, h("th", null, "구성 요소"), h("th", null, "내용"), h("th", null, ""))),
          h("tbody", null, rows.map(([t, k]) => h("tr", null, h("td", {class:"k"}, t), h("td", null, g[k]),
            h("td", {style:"width:48px;text-align:right"}, h("button", {class:"edit", onclick:() => { S.modal = {type:"gbs", key:k, label:t, val:g[k]}; render(); }}, "수정")))))),
        h("div", {style:"display:flex;justify-content:flex-end"}, h("button", {class:"tbtn2 y", onclick:() => { S.tStep = 21; S.previewIdx = 0; render(); }}, "학생 화면 자세히 보기 →"))),
      h("div", {class:"col", style:"gap:14px"},
        h("section", {class:"tcard"}, h("div", {class:"thead"}, h("h3", null, "수업 흐름"), h("span", {class:"tlink"}, total + "분")),
          h("div", {class:"fbar"}, g.flow.map((f, k) => h("i", {style:`flex:${f.min};background:${FLOW_COLORS[k % FLOW_COLORS.length]}`}))),
          h("div", null, g.flow.map((f, k) => h("div", {class:"fitem"}, h("i", {style:`background:${FLOW_COLORS[k % FLOW_COLORS.length]}`}),
            h("div", null, h("b", null, f.stage), h("div", {class:"d"}, f.desc)), h("b", null, f.min + "분"))))),
        h("section", {class:"tcard"}, h("div", {class:"thead"}, h("h3", null, "확정 전 확인"), h("span", {class:"tlink"}, `${nChk}/4`)),
          h("div", null, CHECKS.map(([t, s], k) => h("label", {class:"chk"}, h("input", {type:"checkbox", id:"chk" + k, checked:S.draft.checks[k], onchange:e => { S.draft.checks[k] = e.target.checked; saveDraft(); render(); }}),
            h("div", null, h("b", null, t), h("span", null, s)))))))));
}

/* ---------- P2-B 학생 화면 미리보기 ---------- */
function prepPreview(){
  const scr = S.draft.screens, k = S.previewIdx, sc = scr[k];
  const pin = (label, field) => h("div", {class:"pin"}, h("button", {onclick:() => { S.modal = {type:"screen", idx:k, field}; render(); }}, icon("edit"), label));
  const dots = h("div", {class:"row", style:"gap:12px;flex-wrap:nowrap"}, h("div", {class:"dots"}, scr.map((_, j) => h("i", {class: j < k ? "done" : j === k ? "cur" : ""}))), h("b", {class:"small"}, `${k+1} / ${scr.length}`));
  return h("div", {class:"col", style:"gap:14px"},
    prepTabs([h("button", {class:"tbtn2", onclick:() => { S.tStep = 1; render(); }}, "다시 만들기"), h("button", {class:"tbtn2 y", onclick:confirmScenario}, "시나리오 확정")]),
    h("section", {class:"tcard", style:"gap:14px"},
      h("div", {class:"pvtop"}, h("div", null, h("button", {class:"btn ghost sm", onclick:() => { S.tStep = 2; render(); }}, "← 요약으로 돌아가기")), dots,
        h("div", {class:"small muted", style:"text-align:right"}, `${sc.group} · ${sc.title}`)),
      h("div", {class:"pvshell"},
        h("div", {class:"pvscroll"},
          stuHeader({chip:`${sc.group} · ${sc.title}`, xp:100 * k, coins:0, groupNo:3, groupName:"3모둠 행렬탐정", preview:true}),
          h("div", {class:"pvgrid"},
            h("div", {style:"padding:20px;min-width:0"}, h("div", {class:"card", style:"display:flex;flex-direction:column"}, studentScreenBody(k, {preview:true, pin}))),
            h("div", {class:"pvcoach"}, h("div", {class:"row", style:"gap:8px"}, h("img", {src:"logo.png", alt:"", class:"mascot"}), h("b", {class:"grow"}, "AI 코치"), h("span", {class:"tiny muted"}, "접기")),
              pin("코치 질문 수정", "first"), h("div", {class:"bub ai", style:"max-width:100%"}, sc.first)))),
        h("button", {class:"tbtn2 y pvdone", onclick:() => { sc.checked = true; saveDraft(); if (k < scr.length - 1) S.previewIdx++; render(); }}, sc.checked ? "✓ 검토 완료됨" : "✓ 검토 완료")),
      h("div", {class:"row", style:"justify-content:space-between"},
        h("button", {class:"btn", disabled:k === 0, onclick:() => { S.previewIdx--; render(); }}, "이전"),
        h("button", {class:"btn", disabled:k === scr.length - 1, onclick:() => { S.previewIdx++; render(); }}, "다음"))));
}

/* ---------- P3 접속 코드 ---------- */
async function confirmScenario(){
  const code = DEMO_CODE; const data = { ...S.draft, createdAt: now(), code };
  await saveSession(code, data);
  S.code = code; ls.set("moa-teacher-code", code); S.coinsByGroup = ls.get("moa-coins-" + code, {}); S.tStep = 3; openBus(code); render();
}
function prep3(){
  const i = S.draft.info, c = S.draft.coach, g = S.draft.gbs;
  const kv = (k, v) => h("div", {class:"kv"}, h("span", null, k), h("b", null, v));
  const data = [["수집 항목","AI 코치와의 대화, 풀이와 수정 기록, 오개념과 정서 상태 분석"],["이용 목적","수업 중 지도와 과정 중심 평가"],["열람 범위","담당 교사"],["보관 기간","수업과 평가에 필요한 기간이 지나면 삭제"],["동의 대상","학생과 보호자 (만 14세 미만은 법정대리인)"]];
  const promises = ["이름, 연락처 같은 개인정보를 AI 코치에 입력하지 않습니다.","AI 코치에 묻기 전에 모둠에서 먼저 계산하고 예측합니다.","AI의 답은 틀릴 수 있으므로 직접 확인합니다.","반별 선호도와 후보지 점수는 탐구를 위한 가상의 값입니다."];
  return h("div", {class:"col", style:"gap:14px"},
    prepTabs([h("button", {class:"tbtn2", onclick:() => { S.tStep = 2; render(); }}, "이전"), h("button", {class:"tbtn2 y", onclick:() => { S.view = "dash"; S.tTab = "groups"; render(); }}, "수업 시작")]),
    h("div", {class:"tg2", style:"grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr)"},
      h("section", {class:"tcard"}, h("div", {class:"thead"}, h("h3", null, g.title), h("span", {class:"tlink"}, "시나리오 확정")),
        h("div", {class:"codebox"}, h("span", {class:"small muted"}, "접속 코드"), h("div", {class:"c"}, "MOA " + S.code),
          h("div", {class:"row", style:"justify-content:center;gap:8px"},
            h("button", {class:"tbtn2 o", onclick:e => { const b = e.currentTarget; navigator.clipboard?.writeText("MOA " + S.code).then(() => { b.textContent = "복사했어요"; }).catch(() => { b.textContent = "MOA " + S.code; }); }}, "코드 복사"),
            h("button", {class:"tbtn2 o", onclick:() => { S.bigCode = true; render(); }}, "크게 띄우기"))),
        h("div", null, kv("대상", "1학년 3반 · 6모둠"), kv("단원", `${i.subject} · ${i.unit3}`), kv("수업 시간", g.flow.reduce((t, f) => t + f.min, 0) + "분"),
          kv("접속 방법", "접속 코드와 모둠 번호 입력"), kv("AI 코치 말투", c.tone), kv("사용 기간", "오늘 수업이 끝날 때까지"))),
      h("div", {class:"col", style:"gap:14px"},
        h("section", {class:"tcard"}, h("div", {class:"thead"}, h("h3", null, "데이터 수집 안내"), h("span", {class:"tlink"}, "학생·보호자 동의 필요")),
          h("table", {class:"ttab"}, h("thead", null, h("tr", null, h("th", null, "항목"), h("th", null, "내용"))), h("tbody", null, data.map(([k, v]) => h("tr", null, h("td", {class:"k"}, k), h("td", null, v)))))),
        h("section", {class:"tcard"}, h("div", {class:"thead"}, h("h3", null, "학생이 접속할 때 확인하는 약속"), h("span", {class:"tlink"}, "접속 화면에 자동 표시")),
          h("div", null, promises.map((p, k) => h("div", {class:"prom"}, h("b", null, String(k + 1)), h("span", null, p))))))));
}
function bigCodeView(){
  return h("div", {class:"bigcode", role:"dialog", "aria-label":"접속 코드", onclick:() => { S.bigCode = false; render(); }},
    h("div", {style:"font-size:22px;opacity:.85"}, "접속 코드"), h("div", {class:"c"}, "MOA " + S.code),
    h("div", {style:"font-size:16px;opacity:.85"}, "링크를 열고 '학생으로 시작' → 코드 입력 · 화면을 누르면 닫혀요"));
}

/* ---------- T01 모둠 현황 ---------- */
function dashTabs(extra){
  return h("div", {class:"ttop"}, h("nav", {class:"ttabs", "aria-label":"대시보드"},
    h("button", {"aria-current":String(S.tTab !== "stats"), onclick:() => { S.tTab = "groups"; render(); }}, "모둠 현황"),
    h("button", {"aria-current":String(S.tTab === "stats"), onclick:() => { S.tTab = "stats"; render(); }}, "전체 통계")), extra);
}
function donut(parts, cls = ""){
  const tot = parts.reduce((t, p) => t + p[1], 0) || 1; let acc = 0;
  const stops = parts.filter(p => p[1] > 0).map(p => { const a = acc / tot * 360; acc += p[1]; return `${p[2]} ${a}deg ${acc / tot * 360}deg`; });
  return h("div", {class:"donut " + cls, style:`background:${stops.length ? `conic-gradient(${stops.join(",")})` : "var(--line)"}`, role:"img", "aria-label":parts.map(p => `${p[0]} ${p[1]}`).join(", ")});
}
function toastEl(){
  const t = S.toast; if (!t) return null;
  const ack = () => { S.ack = {...(S.ack || {}), [t.group]: t.at}; S.toast = null; };
  return h("div", {class:"ttoast", role:"status"}, h("i", {class:"rd"}), h("span", {class:"small"}, h("em", null, "도움 요청 "), h("b", {style:"font-weight:500"}, t.group)),
    h("button", {class:"tbtn2", style:"background:var(--sunken)", onclick:() => { ack(); render(); }}, "확인"),
    h("button", {class:"tbtn2 y", onclick:() => { S.selGroup = t.group; ack(); render(); }}, "모둠 보기"));
}
function dashView(){
  const list = groupsList(); const sel = list.find(g => g.name === S.selGroup) || list[0] || null; if (sel) S.selGroup = sel.name;
  const cnt = k => list.filter(g => gStatus(g) === k).length;
  const avg = list.length ? Math.round(list.reduce((t, g) => t + g.done.size / 8, 0) / list.length * 100) : 0;
  const legendKeys = ["focus","fun","conf","frus"].concat(cnt("idle") ? ["idle"] : []);
  return h("div", {class:"col", style:"gap:14px"},
    dashTabs(toastEl()),
    h("div", {class:"tg-wide"},
      h("section", {class:"tcard"},
        h("div", {class:"row", style:"align-items:flex-start;flex-wrap:nowrap"},
          h("div", {class:"grow"}, h("h3", null, "모둠별 진행 현황"), h("div", {class:"tiny muted", style:"margin-top:6px"}, `참여 ${list.length}모둠 · 평균 진행률 ${avg}%`)),
          donut(legendKeys.map(k => [STATUS[k][0], cnt(k), STATUS[k][1]])),
          h("div", {class:"legend"}, legendKeys.map(k => h("div", null, h("i", {class:"dot", style:`background:${STATUS[k][1]};margin:0`}), `${STATUS[k][0]} ${cnt(k)}`)))),
        list.length ? h("div", {style:"overflow-x:auto"}, h("table", {class:"gt"},
          h("thead", null, h("tr", null, ["모둠","진행 상황","학생 상태","오개념","알림","보상",""].map(t => h("th", null, t)))),
          h("tbody", null, list.map(g => { const st = groupState(g); const s = STATUS[st.status]; const sc = SCREEN_DEFAULTS[Math.min(g.stage, 7)];
            return h("tr", {class: sel && g.name === sel.name ? "sel" : "", style:"cursor:pointer", onclick:() => { S.selGroup = g.name; render(); }},
              h("td", {style:"white-space:nowrap"}, h("span", {class:"gno"}, String(g.no || "-")), h("span", {class:"gname"}, g.short)),
              h("td", {class:"prog"}, h("div", {class:"lab"}, `${sc.group} · ${sc.title}`), h("div", {class:"row2"}, h("span", {class:"bar2"}, h("i", {style:`width:${g.done.size / 8 * 100}%`})), h("span", {class:"n"}, `${g.done.size}/8`))),
              h("td", {style:"white-space:nowrap"}, h("i", {class:"dot", style:`background:${s[1]}`}), s[0]),
              h("td", {class:"misc"}, g.mis ? [h("b", null, g.mis), h("span", null, g.wrongTotal + "회")] : h("span", {class:"muted"}, "-")),
              h("td", null, st.req ? h("span", {class:"ach r"}, "도움 요청") : st.need ? h("span", {class:"ach o"}, "도움 필요") : h("span", {class:"muted"}, "-")),
              h("td", null, h("button", {class:"cbtn" + (st.pending.length ? " on" : ""), disabled:!st.pending.length, onclick:e => { e.stopPropagation(); S.selGroup = g.name; S.tTab = "detail"; render(); }}, h("i", {class:"cn"}), "코인 주기")),
              h("td", null, h("button", {class:"go", "aria-label":g.name + " 자세히 보기", onclick:e => { e.stopPropagation(); S.selGroup = g.name; S.tTab = "detail"; render(); }}, "›")));
          })))) : h("div", {class:"empty2"}, `아직 접속한 모둠이 없습니다. 학생에게 접속 코드 MOA ${S.code}를 알려 주세요.`, h("br"), h("span", {class:"tiny"}, "시연: 이 링크를 새 탭에서 열고 '학생으로 시작'을 누르면 됩니다.")),
        h("div", {class:"foot"}, "도움 요청: 모둠이 [선생님!] 버튼을 누른 경우. 도움 필요: 버튼은 누르지 않았지만 같은 활동에서 3회 이상 틀렸거나 5분 넘게 입력이 없는 모둠(AI 판단). 최종 판단은 교사가 합니다.")),
      sel ? sidePanel(sel, list) : h("section", {class:"tcard"}, h("div", {class:"empty2"}, "모둠이 접속하면 여기에서 활동 기록을 볼 수 있습니다."))));
}
function attemptsChart(g, list){
  const W0 = 300, H0 = 120, pl = 26, pb = 24, n = 8, bw = (W0 - pl) / n;
  const avg = STAGES.map(s => list.reduce((t, x) => t + (x.attempts[s] || 0), 0) / (list.length || 1));
  const mx = Math.max(2, ...STAGES.map(s => g.attempts[s] || 0), ...avg); const y = v => (H0 - pb) - v / mx * (H0 - pb - 8);
  let out = `<svg class="svgc" viewBox="0 0 ${W0} ${H0}" role="img" aria-label="활동별 풀이 횟수">`;
  [0, mx / 2, mx].forEach(v => { out += `<line x1="${pl}" x2="${W0}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${pl - 4}" y="${y(v) + 3}" text-anchor="end">${Math.round(v)}회</text>`; });
  STAGES.forEach((s, i) => { const v = g.attempts[s] || 0; const x = pl + i * bw + bw * .28; if (v) out += `<rect x="${x}" y="${y(v)}" width="${bw * .44}" height="${(H0 - pb) - y(v)}" fill="var(--yellow)"/>`;
    out += `<text x="${pl + i * bw + bw / 2}" y="${H0 - 8}" text-anchor="middle">${esc(SHORT[i])}</text>`; });
  out += `<polyline fill="none" stroke="var(--blue)" stroke-width="1.6" points="${avg.map((v, i) => `${pl + i * bw + bw / 2},${y(v)}`).join(" ")}"/>`;
  avg.forEach((v, i) => { out += `<circle cx="${pl + i * bw + bw / 2}" cy="${y(v)}" r="3" fill="var(--surface)" stroke="var(--blue)" stroke-width="1.5"/>`; });
  const box = h("div"); box.innerHTML = out + "</svg>"; return box;
}
function sidePanel(g, list){
  const sc = SCREEN_DEFAULTS[Math.min(g.stage, 7)]; const lw = g.lastWrong;
  return h("section", {class:"tcard"},
    h("div", {class:"thead"}, h("h3", null, g.name), h("button", {class:"tbtn2 o", onclick:() => { S.tTab = "detail"; render(); }}, "상세 보기")),
    h("div", null, h("div", {class:"tiny muted"}, "현재 활동"), h("div", {style:"font-weight:700;font-size:16px;margin-top:2px"}, `${sc.group} · ${sc.title}`)),
    h("div", {class:"segp"}, STAGES.map(s => h("i", {class: g.done.has(s) ? "on" : ""}))),
    h("div", {class:"row", style:"justify-content:space-between"}, h("span", {class:"tiny muted"}, "활동별 풀이 횟수"),
      h("span", {class:"legend", style:"flex-direction:row;gap:10px"}, h("div", null, h("i", {class:"dot", style:"background:var(--yellow);margin:0"}), g.short), h("div", null, h("i", {class:"dot", style:"background:var(--blue);margin:0"}), "학급 평균"))),
    attemptsChart(g, list),
    h("div", {class:"tiny muted"}, "확인이 필요한 풀이"),
    h("div", {class:"wbox"}, lw ? [h("div", {style:"font-weight:500"}, stageTitle(lw.stage)), h("div", {style:"color:var(--red);margin-top:4px"}, lw.err), h("div", {class:"tiny muted", style:"margin-top:4px"}, new Date(lw.t).toTimeString().slice(0, 5) + " 제출")] : h("span", {class:"muted"}, "아직 틀린 풀이가 없습니다.")),
    h("div", {class:"tiny muted"}, "순회지도 때 물어볼 질문"),
    h("div", {class:"qbox2"}, sc.first));
}

/* ---------- T02 전체 통계 ---------- */
function statsView(){
  const list = groupsList();
  const rate = g => { const t = Object.values(g.judged).reduce((a, j) => a + j[1], 0); const c = Object.values(g.judged).reduce((a, j) => a + j[0], 0); return t ? c / t : null; };
  const tries = g => Object.values(g.attempts).reduce((a, b) => a + b, 0);
  // 분포도
  const W0 = 420, H0 = 200, pl = 34, pb = 24, mxX = Math.max(6, ...list.map(tries));
  let sc = `<svg class="svgc" viewBox="0 0 ${W0} ${H0}" role="img" aria-label="모둠 분포도">`;
  [0, .2, .4, .6, .8, 1].forEach(v => { const y = (H0 - pb) - v * (H0 - pb - 10); sc += `<line x1="${pl}" x2="${W0}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="${pl - 4}" y="${y + 3}" text-anchor="end">${v * 100}%</text>`; });
  for (let k = 0; k <= 5; k++) { const v = Math.round(mxX / 5 * k); const x = pl + v / mxX * (W0 - pl - 10); sc += `<text x="${x}" y="${H0 - 8}" text-anchor="middle">${v}회</text>`; }
  list.forEach(g => { const r = rate(g); if (r == null) return; const x = pl + tries(g) / mxX * (W0 - pl - 10), y = (H0 - pb) - r * (H0 - pb - 10); const st = groupState(g); const col = st.req || st.need ? "var(--red)" : "var(--blue)";
    sc += `<circle cx="${x}" cy="${y}" r="6" fill="${col}"/><text x="${x}" y="${y - 10}" text-anchor="middle" style="fill:var(--fg);font-size:10px">${esc(g.no ? g.no + "모둠" : g.short)}</text>`; });
  const scatter = h("div"); scatter.innerHTML = sc + "</svg>";
  // 활동별 분포
  const per = STAGES.map((s, i) => ({n:list.filter(g => Math.min(g.stage, 7) === i).length, r:(() => { let c = 0, t = 0; list.forEach(g => { const j = g.judged[s]; if (j) { c += j[0]; t += j[1]; } }); return t ? c / t : null; })()}));
  const W1 = 420, H1 = 200, mxN = Math.max(2, ...per.map(p => p.n)), bw = (W1 - 60) / 8;
  let ac = `<svg class="svgc" viewBox="0 0 ${W1} ${H1}" role="img" aria-label="활동별 모둠 분포">`;
  [0, .25, .5, .75, 1].forEach(v => { const y = (H1 - pb) - v * (H1 - pb - 10); ac += `<line x1="30" x2="${W1 - 30}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="26" y="${y + 3}" text-anchor="end">${v * 100}%</text>${Number.isInteger(mxN * v) ? `<text x="${W1 - 26}" y="${y + 3}">${mxN * v}</text>` : ""}`; });
  per.forEach((p, i) => { const x = 30 + i * bw; const bh = p.n / mxN * (H1 - pb - 10); if (p.n) ac += `<rect x="${x + bw * .3}" y="${(H1 - pb) - bh}" width="${bw * .4}" height="${bh}" fill="var(--yellow)"/>`; ac += `<text x="${x + bw / 2}" y="${H1 - 8}" text-anchor="middle">${esc(SHORT[i])}</text>`; });
  const pts = per.map((p, i) => p.r == null ? null : [30 + i * bw + bw / 2, (H1 - pb) - p.r * (H1 - pb - 10)]).filter(Boolean);
  if (pts.length > 1) ac += `<polyline fill="none" stroke="var(--blue)" stroke-width="1.6" points="${pts.map(p => p.join(",")).join(" ")}"/>`;
  pts.forEach(p => { ac += `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="var(--surface)" stroke="var(--blue)" stroke-width="1.5"/>`; });
  const actChart = h("div"); actChart.innerHTML = ac + "</svg>";
  // 오개념
  const mis = {}; list.forEach(g => Object.entries(g.misCounts).forEach(([k, v]) => { mis[k] = (mis[k] || 0) + v; }));
  const ranks = Object.entries(mis).sort((a, b) => b[1] - a[1]).slice(0, 5); const misTot = Object.values(mis).reduce((a, b) => a + b, 0) || 1; const misMax = ranks[0]?.[1] || 1;
  // 고친 오류
  let fixed = 0, open = 0; list.forEach(g => Object.entries(g.wrongMap).forEach(([s, w]) => { if (w > 0) (g.done.has(s) ? fixed++ : open++); }));
  const tot = fixed + open || 1;
  return h("div", {class:"col", style:"gap:14px"}, dashTabs(toastEl()),
    h("div", {class:"tg2"},
      h("section", {class:"tcard"}, h("div", {class:"thead"}, h("h3", null, "모둠 분포도"), h("span", {class:"legend", style:"flex-direction:row;gap:10px"}, h("div", null, h("i", {class:"dot", style:"background:var(--blue);margin:0"}), "일반"), h("div", null, h("i", {class:"dot", style:"background:var(--red);margin:0"}), "도움 필요"))),
        h("div", {class:"tiny muted"}, "정답률 (세로) · 풀이 횟수 (가로)"), scatter),
      h("section", {class:"tcard"}, h("div", {class:"thead"}, h("h3", null, "활동별 모둠 분포"), h("span", {class:"legend", style:"flex-direction:row;gap:10px"}, h("div", null, h("i", {class:"dot", style:"background:var(--yellow);margin:0"}), "모둠 수"), h("div", null, h("i", {class:"dot", style:"background:var(--blue);margin:0"}), "정답률"))), actChart)),
    h("div", {class:"tg2", style:"grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)"},
      h("section", {class:"tcard"}, h("h3", null, "자주 나타난 오개념"),
        ranks.length ? h("div", null, h("div", {class:"rank tiny muted"}, h("span", null, "순위"), h("span", null, "오개념"), h("span", null, "발생 건수"), h("span", null, "비율")),
          ranks.map(([k, v], i) => h("div", {class:"rank"}, h("span", {style:i === 0 ? "color:var(--blue)" : ""}, String(i + 1)), h("span", null, k),
            h("span", {class:"row", style:"gap:6px;flex-wrap:nowrap"}, h("i", {class:"b", style:`width:${v / misMax * 80}%`}), h("b", {class:"tiny"}, v + "건")), h("span", null, Math.round(v / misTot * 100) + "%")))) : h("div", {class:"empty2"}, "아직 기록된 오개념이 없습니다.")),
      h("section", {class:"tcard"}, h("h3", null, "AI 힌트 후 스스로 고친 오류"),
        h("div", {class:"row", style:"gap:24px;flex-wrap:nowrap"}, donut([["고침", fixed, "var(--blue)"], ["아직 못 고침", open, "var(--line2)"]], "lg"),
          h("div", {class:"col grow", style:"gap:10px"}, h("div", {class:"row small"}, h("i", {class:"dot", style:"background:var(--blue);margin:0"}), h("span", {class:"grow"}, "고침"), h("b", null, `${fixed}건 (${Math.round(fixed / tot * 100)}%)`)),
            h("div", {class:"row small"}, h("i", {class:"dot", style:"background:var(--line2);margin:0"}), h("span", {class:"grow"}, "아직 못 고침"), h("b", null, `${open}건 (${Math.round(open / tot * 100)}%)`)))),
        h("div", {class:"tiny muted"}, `틀린 적이 있는 활동 ${fixed + open}건 기준`))));
}

/* ---------- T03 모둠 상세 ---------- */
function detailView(){
  const g = groupsList().find(x => x.name === S.selGroup);
  if (!g) { S.tTab = "groups"; return dashView(); }
  const st = groupState(g); const s = STATUS[st.status]; const sc = SCREEN_DEFAULTS[Math.min(g.stage, 7)];
  const kind = {judge:"판정", ai:"AI", me:"학생", call:"호출", sys:"알림", mis:"오개념"}; const kcol = {judge:"var(--red)", ai:"var(--blue)", me:"var(--grey)", call:"var(--red)", sys:"#3B8291", mis:"var(--orange)"};
  const filt = S.logFilter || "all";
  const logs = g.log.filter(l => filt === "all" || (filt === "chat" && (l.k === "ai" || l.k === "me")) || (filt === "judge" && l.k === "judge") || (filt === "mis" && l.k === "judge" && /오답/.test(l.s)));
  let fixed = 0, open = 0; Object.entries(g.wrongMap).forEach(([k, w]) => { if (w > 0) (g.done.has(k) ? fixed++ : open++); });
  const coins = S.coinsByGroup[g.name] || []; const pend = st.pending[0]; const pick = S.coinPick || 2;
  const stageRows = STAGES.slice(0, 4).map(id => { const j = g.judged[id]; const w = g.wrongMap[id] || 0;
    return h("div", {class:"kv", style:"padding:8px 0"}, h("span", null, stageTitle(id)), h("b", null, g.done.has(id) ? (w ? `${w + 1}번째에 정답` : "한 번에 정답") : j ? `풀이 중 · 오답 ${w}회` : "-")); });
  return h("div", {class:"col", style:"gap:14px"},
    h("div", {class:"ttop"},
      h("button", {class:"back", "aria-label":"모둠 현황으로", onclick:() => { S.tTab = "groups"; render(); }}, "‹"),
      h("h2", {style:"font-size:20px"}, g.name),
      st.req ? h("span", {style:"color:var(--red);font-size:14px;font-weight:500"}, "도움 요청") : st.need ? h("span", {style:"color:var(--red);font-size:14px;font-weight:500"}, "AI 추천 · 도움 필요") : null,
      h("span", {class:"grow"}),
      h("nav", {class:"ttabs", style:"flex:none;gap:22px"}, h("button", {"aria-current":"true"}, "상호작용 기록"))),
    h("div", {class:"tg3"},
      h("section", {class:"tcard"}, h("div", {class:"thead"}, h("h3", null, "풀이 변화"), h("span", {class:"tiny muted"}, sc.title)),
        g.lastWrong ? h("div", {class:"col", style:"gap:6px"}, h("div", {class:"small"}, h("b", {style:"font-weight:500"}, stageTitle(g.lastWrong.stage)), " · 마지막 오답"),
          h("div", {class:"small", style:"color:var(--red)"}, g.lastWrong.err), g.done.has(g.lastWrong.stage) ? h("div", {class:"small", style:"color:var(--blue)"}, "→ 다시 풀어 정답") : h("div", {class:"small muted"}, "→ 아직 다시 푸는 중")) : h("div", {class:"empty2"}, "아직 틀린 풀이가 없습니다.")),
      h("section", {class:"tcard"}, h("h3", null, "AI 힌트 후 스스로 고친 오류"),
        h("div", {class:"row", style:"gap:18px;flex-wrap:nowrap"}, donut([["고침", fixed, "var(--blue)"], ["아직 못 고침", open, "var(--line2)"]], "lg"),
          h("div", {class:"col grow", style:"gap:8px"}, h("div", {class:"row small"}, h("i", {class:"dot", style:"background:var(--blue);margin:0"}), h("span", {class:"grow"}, "고침"), h("b", null, fixed + "건")),
            h("div", {class:"row small"}, h("i", {class:"dot", style:"background:var(--line2);margin:0"}), h("span", {class:"grow"}, "아직 못 고침"), h("b", null, open + "건"))))),
      h("section", {class:"tcard", style:"gap:0"}, h("h3", {style:"margin-bottom:6px"}, "학생 상태"),
        h("div", {class:"kv", style:"padding:8px 0"}, h("span", null, "현재 활동"), h("b", null, `${sc.group} · ${sc.title}`)),
        h("div", {class:"kv", style:"padding:8px 0"}, h("span", null, "AI가 분석한 상태"), h("b", {style:`color:${st.status === "frus" || st.status === "conf" ? "var(--red)" : "var(--fg)"}`}, s[0])),
        stageRows.slice(0, 2),
        h("div", {class:"kv", style:"padding:8px 0"}, h("span", null, "오개념"), h("b", null, g.mis ? `${g.mis} ${g.wrongTotal}회` : "-")))),
    h("div", {class:"tg-wide", style:"grid-template-columns:minmax(0,1.7fr) minmax(0,1fr)"},
      h("section", {class:"tcard"}, h("div", {class:"thead"}, h("h3", null, "상호작용 기록"),
          h("div", {class:"ftabs"}, [["all","전체"],["chat","대화"],["judge","판정"],["mis","오개념"]].map(([k, t]) => h("button", {"aria-pressed":String(filt === k), onclick:() => { S.logFilter = k; render(); }}, t)))),
        h("div", {class:"lrow tiny muted", style:"border-bottom:1px solid var(--line2)"}, h("span", null, "시각"), h("span", null, "구분"), h("span", null, "내용")),
        h("div", {style:"max-height:330px;overflow:auto"}, logs.length ? logs.slice(-30).map(l => h("div", {class:"lrow"}, h("span", {class:"t"}, new Date(l.t).toTimeString().slice(0, 5)),
          h("span", {class:"k"}, h("i", {class:"dot", style:`background:${kcol[l.k] || "var(--grey)"}`}), kind[l.k] || l.k), h("span", null, l.s))) : h("div", {class:"empty2"}, "아직 기록이 없습니다."))),
      h("section", {class:"tcard"}, h("div", {class:"thead"}, h("h3", null, "수행 평가 · 코인 지급"), h("span", {class:"tiny muted"}, "누적 " + coins.reduce((t, c) => t + c.n, 0))),
        pend ? h("div", {class:"row small", style:"justify-content:space-between"}, h("span", {class:"muted"}, `${stageGroup(pend)} · ${stageTitle(pend)}`), h("span", {style:"color:var(--blue);font-weight:500"}, "+100 XP 지급됨")) : null,
        pend ? h("div", {class:"small"}, (g.log.filter(l => l.k === "judge" && l.s.includes(stageTitle(pend))).slice(-1)[0]?.s) || "활동을 마쳤습니다.") : h("div", {class:"empty2"}, "아직 평가할 활동이 없습니다. 모둠이 활동을 마치면 코인을 줄 수 있습니다."),
        h("div", {class:"coinpick"}, [[1,"기본"],[2,"좋음"],[3,"훌륭함"]].map(([n, t]) => h("button", {"aria-pressed":String(pick === n), onclick:() => { S.coinPick = n; render(); }}, `코인 ×${n}`, h("span", null, t)))),
        h("label", {class:"tiny muted", for:"coin-fb"}, "피드백 (학생에게 함께 전달)"),
        h("textarea", {class:"tinp", id:"coin-fb", placeholder:"예: 행과 열이 무엇을 뜻하는지 정확하게 설명했어요."}, ""),
        h("button", {class:"tbtn2 y", style:"width:100%", disabled:!pend, onclick:async () => { const fb = document.getElementById("coin-fb")?.value || ""; await giveCoin(g.name, pick, fb, pend); render(); }}, `코인 ${pick}개 보내기`))));
}

/* ---------- 학생 헤더 (학생 화면 · 미리보기 공용) ---------- */
function stuHeader(o){
  return h("header", {class:"sh" + (o.preview ? " pv" : "")}, o.preview ? h("span", {class:"logo"}, h("img", {src:"logo.png", alt:"모아"})) : logoBtn(),
    o.chip ? h("span", {class:"pillsel", style:"display:inline-flex"}, o.chip) : null,
    h("span", {class:"sp"}),
    h("span", {class:"xpill"}, h("span", {class:"xp"}, "XP"), String(o.xp), coinIcon(), String(o.coins)),
    o.groupName ? h("button", {class:"btn call", disabled:o.preview, onclick:o.preview ? null : callTeacher}, icon("bell"), !o.preview && S.helpAt && now() - S.helpAt < 120000 ? "호출함" : "선생님!") : null,
    o.groupName ? h("div", {class:"who"}, h("span", {class:"av"}, String(o.groupNo || "?")), h("div", {class:"txt"}, h("div", {class:"nm"}, o.groupName), h("div", {class:"sub"}, "1학년 3반"))) : null,
    o.extra || null);
}
