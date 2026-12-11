/* voxconsult — demo scenario translations (KO → EN · JA)
   Contract: a scenario may carry `i18n.{en,ja}` at session level (sector,
   parse), on `briefing` (greet, why[], context[], agenda[], timeNote, after,
   chips[], qa[], fallback), on each question (field, short, brief, q, guess,
   intent, claims[], reflect, transcript, followup, pushback) and on each ref
   (kind, label, head, body, highlight, note). `doc` stays in the request's
   original language: the reply letter is always assembled there.
   build_session.py passes these blocks through untouched; the session app
   overlays them when the interview language is not Korean. */
window.VOX_I18N_SCEN = {

  /* ── flagship · public policy ───────────────────────────────── */
  policy: {
    en: {
      sector: "Public policy",
      parse: [
        { label: "Document structure", detail: "3 tables · 12 blanks · 4 footnotes" },
        { label: "Questions and form cells", detail: "6 questions · 9 form cells" },
        { label: "Background linked", detail: "2 statutes · 3 similar consultations" }
      ],
      opening: "This consultation is a review of the draft amendment to the Regional Health Care Plan Guidelines. The request sets out three issues and six questions, and I have read the two relevant statutes and three similar consultations. About ten minutes should be enough. Speak freely and I will fit your answers into the form.",
      briefing: {
        greet: "Good afternoon. I am the AI interviewer who will put this consultation together with you. Before the first question, let me set out why it was requested and what I have already read.",
        why: [
          "The Korea Institute for Health Policy is reviewing a draft amendment to the Regional Health Care Plan Guidelines. Article 7 of the Regional Health Act requires provincial governors and mayors to adopt a plan every four years, but leaves it to the guideline to say which sector takes part and at which stage.",
          "The current guideline only ‘recommends’ participation. The draft changes that wording to ‘shall endeavour to’ and would let the Minister of Health and Welfare set the scope and procedure, so the focus of this consultation is whether it would actually be enforceable. The reply is due on 19 December."
        ],
        context: [
          { kind: "Statute", title: "Regional Health Act, Article 7", text: "It requires a plan every four years and lists five items, but does not name the participating sectors. That is why the participation rule sits in a subordinate guideline." },
          { kind: "Draft", title: "Proposed Article 8-2 (Guarantee of participation)", text: "‘Shall endeavour to guarantee participation’ is a soft provision. Because it is not a duty, it is the ground of the effectiveness argument." },
          { kind: "Precedent", title: "Similar consultation · 2024", text: "A 2024 case gave regional-level consulting and a standard template to municipalities with no Korean medicine staff, and the variation in plan quality fell. It ran by adjusting existing service items, with no separate budget." }
        ],
        agenda: [
          { field: "Legal nature of participation", hint: "keep it advisory, or turn it into a duty" },
          { field: "Timing of participation", hint: "at the review stage, or at the local assessment and priority-setting stage" },
          { field: "Closing the capacity gap", hint: "what fills the gap where a municipality has no Korean medicine staff" }
        ],
        timeNote: "I will take the six questions one at a time over about ten minutes, centred on those three points. If you want the text of an article, I will open it from the drawer.",
        after: "Good. Then let me start with the first question. Please answer as you would in conversation.",
        chips: [
          "Explain the relevant article in more detail",
          "Why is this amendment being pushed now?",
          "How did the similar precedent turn out?",
          "Where does the reply letter go, and how is it used?"
        ],
        qa: [
          { keys: ["deadline", "due", "when", "date"], a: "The reply is due on 19 December 2026, the date set in the request, and the letter is submitted to the Korea Institute for Health Policy by then." },
          { keys: ["article", "statute", "legal", "basis", "article 7", "parent law", "8-2"], a: "The governing provision is Article 7 of the Regional Health Act. It requires provincial governors, mayors and district heads to adopt a regional health care plan every four years and lists the five items the plan must contain. It does not say which sector takes part at which stage, so the participation rule sits in a subordinate guideline, and the draft keeps that structure. The proposed Article 8-2 I read alongside it says only that a municipality ‘shall endeavour to guarantee’ participation — a soft provision, with less force than a duty." },
          { keys: ["why", "now", "background", "purpose", "reason", "push"], a: "The current guideline only ‘recommends’ participation, and the criticism has been that municipalities then differ from one another. The draft changes the wording to ‘shall endeavour to’ and would let the Minister of Health and Welfare set the scope and procedure. As I read the request, it wants to know whether that change actually bites, and where participation should start." },
          { keys: ["precedent", "case", "similar", "other", "result"], a: "There is a 2024 precedent: regional-level consulting and a standard template were given to municipalities with no Korean medicine staff, and plan quality varied less afterwards. It ran by adjusting existing service items, with no separate budget. You can use it as the basis for the capacity-gap question today." },
          { keys: ["where", "used", "use", "reflect", "reply", "deliverable", "submit"], a: "The letter is assembled to the nine cells of the request form and submitted to the institute by 19 December. It carries a review opinion by issue and a conclusion with recommendations; quotations are tagged as spoken, statute or document." },
          { keys: ["time", "long", "minutes", "questions", "length"], a: "Six questions, about ten minutes. I ask one at a time and check once more only when an answer is thin. Pressing ‘wrap up now’ at any point assembles the letter with the remaining cells left open." },
          { keys: ["budget", "cost", "finance", "money"], a: "The request has no cost estimate. In the precedent I read, existing plan-making service items were adjusted, so no separate budget was needed. The fourth question today asks about the burden on municipalities." }
        ],
        fallback: "I can only speak to what I have read: the request, Article 7 of the Regional Health Act, the proposed Article 8-2, and the 2024 precedent. Tell me which one you want opened and I will show it to you."
      },
      questions: {
        q1: {
          field: "1. Background and core issues",
          short: "Core issues",
          brief: "The amendment tries to name Korean medicine participation in the plan-making procedure. The current guideline only recommends it, so municipalities read it differently, and the draft leaves the timing open.",
          q: "Where do you expect the sharpest disagreement over this amendment?",
          guess: "That the legal nature (advisory or mandatory) and the timing of participation are the core issues",
          intent: "To fix the focus of the following questions by checking which issue comes first.",
          claims: ["Legal nature (advisory or mandatory)", "Timing of participation", "Capacity gap in small municipalities"],
          reflect: "I have set the issues in three branches: legal nature, timing, and the capacity gap.",
          transcript: "Broadly three. First, whether participation stays advisory or becomes a duty; second, at which stage of plan-making it starts; third, how municipalities without Korean medicine staff are supported. The legal nature is where views will divide most.",
          followup: "Of those three, which one puts the most strain on the requesting institute? The draft wording looks more reserved about the timing."
        },
        q2: {
          field: "2. Legal nature of participation",
          short: "Legal nature",
          brief: "The Regional Health Act sets who makes the plan and how, but does not name sector participation. That is why a recommendation in a guideline alone struggles to reduce variation between municipalities.",
          q: "How does enforcement change on the ground when participation is ‘recommended’ rather than ‘required’?",
          guess: "That a recommendation leaves variation in place, and that a duty needs a firmer basis in the parent law",
          intent: "To hear the expert's judgment on the level of obligation, and its basis.",
          claims: ["A recommendation leaves variation", "Parent-law basis needs strengthening", "Decree and guideline together"],
          reflect: "You put the limit of a recommendation and the parent-law problem side by side.",
          transcript: "Left as a recommendation, a municipality can simply not do it, so the variation stays. To make it a duty you need a firmer basis in the parent law; changing the guideline alone carries no force. In practice, amend the enforcement decree and strengthen the guideline in stages.",
          pushback: { persona: "A legislative review officer", text: "There is an objection that imposing a duty in a guideline, without a direct basis in the parent law, is legally strained. How would you answer that?" }
        },
        q3: {
          field: "3. Timing of participation",
          short: "Timing",
          brief: "The draft leaves open the possibility of limiting participation to the plan review stage. But after the local assessment and priority-setting are finished, influence is limited.",
          q: "From which stage does Korean medicine participation have to start to be effective?",
          guess: "That it must start at the local assessment and priority-setting stage",
          intent: "To build a recommendation on the timing of participation.",
          claims: ["Participate at the assessment stage", "Real influence on priority-setting", "Limits of review-stage participation"],
          reflect: "I take it that review-stage participation can amount to a formal check only.",
          transcript: "Korean medicine has to enter at the stage where the local assessment and priorities are set. If you only join at review, the direction is already fixed and you are commenting after the fact. At the latest, join when the health survey results are interpreted.",
          followup: "For a district with no staff to send to priority-setting, would it work for the regional level to carry out that stage on its behalf?"
        },
        q4: {
          field: "4. Fiscal and administrative burden",
          short: "Cost burden",
          brief: "Municipalities worry about the cost of running a council on top of the plan-making contract. The draft has no cost estimate yet.",
          q: "If participation becomes mandatory, how much administrative and fiscal burden would municipalities carry?",
          guess: "That it can be absorbed within the existing service budget, with little added burden",
          intent: "To judge the level of the recommendation against the real cost.",
          claims: ["Absorbed in the existing budget", "Small council running cost", "Regional staff workload adjusted"],
          reflect: "Your judgment is that the added budget is small and existing funds can be adjusted.",
          transcript: "I do not see a large added budget. It is one more line in the existing plan-making contract, and regional support staff can absorb much of it by adjusting current workloads. Running a separate council does add a small meeting cost."
        },
        q5: {
          field: "5. Expected objections and response",
          short: "Objections",
          brief: "Similar participation rules have drawn concerns about overlap with other professions. The same objection is likely in the public consultation on this draft.",
          q: "How should the objection of role overlap or over-regulation be answered?",
          guess: "That the answer is to explain this names an existing role in the plan rather than creating a new one",
          intent: "To put the line of response into the letter.",
          claims: ["Not a new role", "Real role in chronic disease and local resources", "Explain to the council in advance"],
          reflect: "I take the key to be leading with the fact that this states an existing role.",
          transcript: "Other professions may worry about overlap, but Korean medicine already has a real role in chronic disease management and linking local resources. Explaining that this names a role already inside the plan, rather than creating a seat, will reduce the resistance.",
          pushback: { persona: "A practitioner at an inter-professional council", text: "Even if it only states an existing role, with budget and staff fixed, more participation for one sector means less for another. How would you settle that point?" }
        },
        q6: {
          field: "6. Conclusion and recommendation",
          short: "Conclusion",
          brief: "Taken together, the regulation, the timing and the capacity support have to become one recommendation. The conclusion cell takes it in a single sentence.",
          q: "Do you recommend advisory status, a duty, or a staged transition — and why?",
          guess: "That a duty with a two-year grace period and a regional support system is the best combination",
          intent: "To fix the single recommendation that goes into the conclusion cell.",
          claims: ["Turn it into a duty", "Two-year grace period", "Regional support alongside"],
          reflect: "I will put it as a duty with a grace period and a support system attached.",
          transcript: "Go to a duty, but with a two-year grace period and a regional support system in place. That combination secures both the basis and acceptance. During the grace period, distribute the standard template and a model plan first."
        }
      },
      refs: {
        ref1: {
          kind: "Statute",
          label: "Regional Health Act, Article 7",
          head: "Establishment of regional health care plans",
          body: "(1) A provincial governor, mayor or district head shall adopt a regional health care plan every four years for the health of local residents, containing the following: 1. measurement of health care demand; 2. long- and short-term supply measures for regional health care services; 3. procurement and management of health care resources, including staff, organisation and finance; 4. how the delivery system for regional health care services is composed; 5. collection and arrangement of statistics on regional health care.",
          highlight: "shall adopt … every four years",
          note: "It does not list the participating sectors, so the basis for participation sits in a subordinate guideline."
        },
        ref2: {
          kind: "Guideline",
          label: "Regional Health Care Plan Guidelines",
          head: "Chapter 3, Section 2 · Plan-making procedure",
          body: "A municipality sets priorities reflecting the results of the local health survey and prepares the plan after collecting the views of the relevant sectors. In this case, participation of the relevant sectors is recommended.",
          highlight: "participation … is recommended",
          note: "The current advisory clause. The draft would turn this sentence into a duty."
        },
        ref3: {
          kind: "Precedent",
          label: "Similar consultation · 2024",
          head: "Consultation on improving the plan-making procedure (summary)",
          body: "In a case that gave regional-level consulting and a standard template to municipalities without staff, the variation in plan quality was judged to have narrowed. It was run by adjusting existing service items, with no separate budget.",
          highlight: "regional-level consulting and a standard template",
          note: "A precedent that can be cited for closing the capacity gap."
        },
        ref4: {
          kind: "Draft",
          label: "Draft amendment, excerpt",
          head: "Proposed Article 8-2 (Guarantee of participation)",
          body: "A municipality shall endeavour to guarantee the participation of the relevant sectors when making a plan. The scope and procedure of participation follow what the Minister of Health and Welfare determines.",
          highlight: "shall endeavour",
          note: "‘Shall endeavour’ is a soft provision, which is the ground of the effectiveness argument."
        }
      }
    },

    ja: {
      sector: "公共政策",
      parse: [
        { label: "文書構造の解析", detail: "表3個・空欄12個・脚注4個" },
        { label: "設問・記入項目の正規化", detail: "諮問設問6件・様式欄9個" },
        { label: "背景資料の接続", detail: "法令2件・類似諮問3件" }
      ],
      opening: "今回の諮問は「地域保健医療計画策定指針」改正案の検討です。依頼書には論点三つと設問六つがあり、関連法令二件と類似諮問三件をあわせて読んでいます。約10分で足ります。気楽にお話しいただければ、様式の欄に合わせて整理します。",
      briefing: {
        greet: "こんにちは。本日の諮問を一緒に整理するAIインタビュアーです。質問の前に、この諮問がなぜ依頼されたのか、私が何を読んでおいたのかを先に説明します。",
        why: [
          "韓国保健政策研究院が「地域保健医療計画策定指針」の改正案を検討しています。「地域保健法」第7条は、市・道知事と市長・郡守・区庁長に4年ごとの計画策定を定めていますが、どの部門がどの段階で参加するかは指針に委ねています。",
          "現行の指針は、関連部門の参加を「勧告」するにとどまります。改正案はこの文を「努力しなければならない」に変え、参加の範囲と手続を下位規定に委任しようとする案です。実効性があるかが今回の焦点です。回答期限は12月19日です。"
        ],
        context: [
          { kind: "法令", title: "「地域保健法」第7条", text: "4年ごとの計画策定と五つの項目を定めますが、部門別の参加主体は書いていません。参加規定の根拠が下位指針に置かれる理由です。" },
          { kind: "原文", title: "改正案第8条の2（参加の保障）新設案", text: "「参加を保障するよう努めなければならない」という軟性規定です。義務規定ではないため、実効性論争の根拠になります。" },
          { kind: "先例", title: "類似諮問の先例・2024", text: "韓医学の人材がいない基礎自治体に広域単位のコンサルティングと標準様式を提供し、計画の質のばらつきを縮めた事例があります。別途予算なしで既存の役務項目を調整して運営しました。" }
        ],
        agenda: [
          { field: "参加の法的性格", hint: "勧告のままにするか、義務に変えるか" },
          { field: "参加の時点", hint: "審議の段階か、地域診断・優先順位設定の段階か" },
          { field: "力量格差の補完", hint: "韓医学の人材がいない基礎自治体を何で埋めるか" }
        ],
        timeNote: "この三点を中心に、設問六つを約10分にわたって一つずつお伺いします。条文の原文が必要でしたら、そのとき引き出しから開きます。",
        after: "はい、では最初の質問から一つずつお伺いします。気楽にお話しください。",
        chips: [
          "関連条文をもう少し詳しく説明してください",
          "なぜ今この改正を進めるのですか",
          "似た先例では結果はどうでしたか",
          "回答書はどこでどう使われるのですか"
        ],
        qa: [
          { keys: ["期限", "締切", "いつ", "日付"], a: "回答期限は2026年12月19日です。依頼書に書かれた期限で、回答書はその日までに韓国保健政策研究院へ提出されます。" },
          { keys: ["条文", "法令", "法的", "根拠", "第7条", "上位法", "8条の2"], a: "根拠となる条文は「地域保健法」第7条です。市・道知事や市長・郡守・区庁長が4年ごとに地域保健医療計画を策定することを定め、計画に含める五つの項目を列挙しています。ただし、どの部門がどの段階で参加するかはこの条文にありません。だから参加規定は下位指針に置かれ、改正案もその構造をそのまま残しています。あわせて読んだ改正案第8条の2は「参加を保障するよう努めなければならない」という軟性規定で、義務規定とは拘束力が異なります。" },
          { keys: ["なぜ", "今", "背景", "趣旨", "理由", "推進"], a: "現行指針が参加を「勧告」にとどめているため、自治体ごとのばらつきが残るという指摘が続いたためです。改正案はその文を「努力しなければならない」に変え、参加の範囲と手続を保健福祉部長官が定めるよう委任しようとする案です。依頼書は、この改正が実際に実効性を持つのか、参加の時点をどこに置くべきかを確かめたいものと読みました。" },
          { keys: ["先例", "事例", "類似", "他の", "結果"], a: "2024年の類似諮問の先例があります。韓医学の人材がいない基礎自治体に広域単位のコンサルティングと標準様式を提供し、計画の質のばらつきが減ったという評価がありました。別途予算なしで、既存の役務項目を調整して運営しています。本日の力量格差の設問で、この先例を根拠に使えます。" },
          { keys: ["どこ", "使", "活用", "反映", "回答", "成果物", "提出"], a: "回答書は依頼書様式の空欄九つに合わせて作成され、12月19日までに韓国保健政策研究院へ提出されます。論点別の検討意見と結論・勧告で構成し、引用は発言・法令・文献に区別して示します。" },
          { keys: ["時間", "分量", "設問", "どのくらい", "長さ"], a: "設問は六つ、約10分です。一度に一つずつお伺いし、答えが短いときだけもう一度確認します。いつでも「今すぐ終える」を押せば、残りの欄を空けたまま回答書を作成します。" },
          { keys: ["予算", "費用", "財政", "お金"], a: "依頼書に費用の見積りはありません。あわせて読んだ先例では、既存の計画策定役務の項目を調整し、別途予算なしで運営していました。本日の四番目の設問で、自治体の負担をお伺いします。" }
        ],
        fallback: "私が読んだのは、依頼書、「地域保健法」第7条、改正案第8条の2、2024年の類似諮問の先例までです。このうちどれを開くか言っていただければ、その資料をお見せします。"
      },
      questions: {
        q1: {
          field: "1. 諮問の背景と核心論点",
          short: "核心論点",
          brief: "今回の改正は、地域保健医療計画の策定手続に韓医学部門の参加を明記しようとする試みです。現行指針は参加を勧告にとどめるため自治体ごとに解釈が分かれ、改正案は参加の時点に留保的な表現を残しています。",
          q: "今回の改正案で、最も見解が分かれるのはどこだとお考えですか。",
          guess: "参加の法的性格（勧告か義務か）と参加の時点が核心論点だという仮説",
          intent: "論点の優先順位を確かめ、以降の質問の焦点を決めます。",
          claims: ["法的性格（勧告か義務か）", "参加の時点", "基礎自治体の力量格差"],
          reflect: "論点を法的性格・参加の時点・力量格差の三つに整理しました。",
          transcript: "大きく三つです。一つ目は参加を勧告にするか義務にするか、二つ目は計画策定のどの段階から参加するか、三つ目は韓医学の人材がいない基礎自治体をどう支援するか。なかでも法的性格が最も分かれると思います。",
          followup: "この三つのうち、依頼機関が最も負担を感じているのはどこだとお考えですか。改正案の文言を見ると、参加の時点に留保的な表現が残っています。"
        },
        q2: {
          field: "2. 参加の法的性格",
          short: "法的性格",
          brief: "「地域保健法」は計画策定の主体と手続を定めますが、部門別の参加を直接明記してはいません。そのため指針の勧告条項だけでは、自治体ごとのばらつきを縮めにくいという指摘があります。",
          q: "参加を「勧告」に置く場合と「義務」に置く場合で、現場の執行力はどう変わるとお考えですか。",
          guess: "勧告だけではばらつきが残り、義務化には上位法の根拠補強が必要だという仮説",
          intent: "勧告の水準に対する専門家の判断と、その根拠を確かめます。",
          claims: ["勧告だけではばらつきが残る", "上位法の根拠補強が必要", "施行令と指針の併用"],
          reflect: "勧告の限界と上位法の根拠の問題をあわせて指摘されました。",
          transcript: "勧告にしておくと、自治体がやらなくても済むのでばらつきはそのまま残ります。ただ義務にするには上位法の根拠が弱く、指針だけを直しても強制力はありません。施行令に手を入れ、指針は段階的に強めるのが現実的だと思います。",
          pushback: { persona: "立法検討の実務者", text: "上位法に直接の根拠がないのに、指針で義務を定めるのは法理上無理があるという反論があります。この反論にはどう答えますか。" }
        },
        q3: {
          field: "3. 参加の時点",
          short: "参加の時点",
          brief: "改正案は、参加の時点を「計画審議の段階」に限る可能性を残しています。しかし地域診断と優先順位の設定が終わった後では、実質的な影響力は大きくないという懸念があります。",
          q: "韓医学部門はどの段階から参加すれば実効性があるとお考えですか。",
          guess: "地域診断・優先順位設定の段階から参加すべきだという仮説",
          intent: "参加の時点についての勧告案をつくるため。",
          claims: ["地域診断の段階から参加", "優先順位設定への実質的影響", "審議段階参加の限界"],
          reflect: "審議段階だけの参加は形式的な検討にとどまりうる、という判断として受け取りました。",
          transcript: "韓医学部門は、地域診断と優先順位を決める段階から入らないと実効性がありません。審議段階だけの参加では、方向がすでに決まった後に意見を出す構造になります。遅くとも健康調査の結果を解釈する段階には入るべきです。",
          followup: "優先順位設定の段階に参加できる人材がいない地域では、その段階だけ広域が代行するやり方も可能だとお考えですか。"
        },
        q4: {
          field: "4. 財政・行政負担",
          short: "財政負担",
          brief: "自治体は、計画策定の役務とは別に協議体の運営費を心配しています。改正案にはこの費用の見積りがまだありません。",
          q: "参加を義務化した場合、自治体が負担する行政・財政の費用はどの程度だとお考えですか。",
          guess: "既存の役務予算の範囲で吸収でき、追加負担は大きくないという仮説",
          intent: "義務化の実際の費用を確かめ、勧告の水準を判断します。",
          claims: ["既存役務予算で吸収", "協議体運営費は少額", "広域人材の業務調整"],
          reflect: "追加予算は大きくなく、既存予算の調整で可能だという判断です。",
          transcript: "追加予算は大きくないと見ています。既存の計画策定役務に項目を一つ足す程度で、広域支援の人材は既存人員の業務調整でかなり吸収できます。ただ協議体を別に運営すれば、少額の会議費は発生します。"
        },
        q5: {
          field: "5. 想定される反論と対応",
          short: "想定反論",
          brief: "類似の参加規定をめぐって、他職域との役割の重複が懸念された事例があります。今回の改正案への意見募集でも同じ反論が出る可能性があります。",
          q: "役割の重複や過剰な規制という反論には、どう対応すべきだとお考えですか。",
          guess: "新しい役割をつくるのではなく、計画内の既存の役割を明記するものだと説明する必要があるという仮説",
          intent: "反論への対応の論理を回答書に入れるため。",
          claims: ["新設ではない", "慢性疾患・地域資源連携の実際の役割", "協議体への事前説明"],
          reflect: "既存の役割の明記だという点を前面に出すのが要点だと理解しました。",
          transcript: "他の職域は役割の重複を心配するかもしれませんが、韓医学部門は慢性疾患の管理や地域資源の連携で、すでに実際の役割があります。新しく席をつくるのではなく、計画にあった役割を明記するのだと説明すれば、反発は減るはずです。",
          pushback: { persona: "職域協議体の実務者", text: "「既存の役割の明記」だとしても、予算と人材が限られている状況で参加の機会が増えれば、他の部門の取り分が減るという反論が出ます。この点はどう整理しますか。" }
        },
        q6: {
          field: "6. 結論と勧告",
          short: "結論",
          brief: "五つの設問を総合すると、規定の方式・参加の時点・力量の補完を一つの勧告案にまとめる必要があります。回答書の結論欄には一文にまとめた勧告が入ります。",
          q: "勧告・義務・段階的移行のうち、どれを勧告し、その理由は何ですか。",
          guess: "義務への移行＋2年の猶予＋広域支援体制の組合せが最善だという仮説",
          intent: "回答書の結論欄に入る単一の勧告案を確定します。",
          claims: ["義務への移行", "2年の施行猶予", "広域支援体制の併用"],
          reflect: "義務への移行に猶予と支援体制を添える案として整理します。",
          transcript: "義務規定に進むが、2年の猶予と広域支援体制をあわせて置くことを勧告します。根拠と受容性を同時に確保できる組合せだと思います。猶予期間には標準様式と例示計画書を先に配布するのがよいでしょう。"
        }
      },
      refs: {
        ref1: {
          kind: "法令",
          label: "「地域保健法」第7条",
          head: "地域保健医療計画の策定等",
          body: "① 市・道知事または市長・郡守・区庁長は、地域住民の健康増進のため、次の各号を含む地域保健医療計画を4年ごとに策定しなければならない。1. 保健医療需要の測定　2. 地域保健医療サービスに関する長期・短期の供給対策　3. 人材・組織・財政など保健医療資源の調達及び管理　4. 地域保健医療サービスの提供のための伝達体系の構成方策　5. 地域保健医療に関する統計の収集及び整理",
          highlight: "4年ごとに策定しなければならない",
          note: "部門別の参加主体を列挙していないため、参加規定の根拠は下位指針に置かれます。"
        },
        ref2: {
          kind: "指針",
          label: "「地域保健医療計画策定指針」",
          head: "第3章2節・計画策定手続",
          body: "自治体は地域社会健康調査の結果を反映して優先順位を設定し、関連部門の意見を収集して計画を用意する。この場合、関連部門の参加は勧告する。",
          highlight: "参加は勧告する",
          note: "現行の勧告条項。改正案はこの文を義務規定に変えることを検討しています。"
        },
        ref3: {
          kind: "先例",
          label: "類似諮問の先例・2024",
          head: "地域計画策定手続の改善諮問（要約）",
          body: "人材がいない基礎自治体を対象に、広域単位のコンサルティングと標準様式を提供した事例では、計画の質のばらつきが縮んだという評価があった。別途予算なしで既存の役務項目を調整して運営した。",
          highlight: "広域単位のコンサルティングと標準様式",
          note: "力量格差の補完の論拠として引用できる先例です。"
        },
        ref4: {
          kind: "原文",
          label: "改正案全文の抜粋",
          head: "第8条の2（参加の保障）新設案",
          body: "自治体は計画策定の際、関連部門の参加を保障するよう努めなければならない。参加の範囲と手続は保健福祉部長官が定めるところによる。",
          highlight: "努めなければならない",
          note: "「努めなければならない」という軟性規定で、実効性論争の根拠になります。"
        }
      }
    }
  },

  /* ── academic · research ────────────────────────────────────── */
  research: {
    en: {
      sector: "Academia · research",
      parse: [
        { label: "Document structure", detail: "5 tables · 7 footnotes" },
        { label: "Review items normalised", detail: "5 review points" },
        { label: "Background linked", detail: "3 prior SAPs · CONSORT 2025" }
      ],
      opening: "This is an advance review of the statistical analysis plan for a randomised controlled trial. I have read the protocol and the SAP draft and sorted them into five points: sample size, interim analysis, missing data, multiplicity and reporting. About eight minutes.",
      briefing: {
        greet: "Good afternoon. I am the AI interviewer who will put this review together with you. Before the first question, let me explain why it was requested and what I have read.",
        why: [
          "The editorial board of the Korean Journal of Health Sciences has asked for an advance review of the statistical analysis plan of a manuscript due for submission. It is the stage before analysis begins, meant to catch design gaps, and the reply is due on 15 December.",
          "The SAP draft assumes 64 per arm, one interim analysis and complete-case analysis. What is missing is the source of the assumptions, type I error control and the reproducibility items. Those three are the centre of today's review."
        ],
        context: [
          { kind: "Draft", title: "SAP draft · protocol v3", text: "It proposes 64 per arm with a 0.5 SD difference, 80% power and 15% attrition. The source of the assumptions differs in part from the protocol, and confidence intervals are missing." },
          { kind: "Precedent", title: "Three prior SAPs", text: "Cases that require the source and confidence interval of the effect size for the sample size, and an alpha spending function with stopping rules for any interim analysis." },
          { kind: "Guideline", title: "CONSORT 2025 · statistical items", text: "Requires reporting the number of missing values and how they were handled, multiplicity adjustment, whether analysis code is available, and when the plan was pre-registered." }
        ],
        agenda: [
          { field: "Sample size and interim analysis", hint: "source of assumptions, alpha spending and stopping rules" },
          { field: "Missing data and multiplicity", hint: "missingness assumption and adjustment for secondary endpoints" },
          { field: "Reproducibility", hint: "analysis code, data dictionary, pre-registration" }
        ],
        timeNote: "The five questions take about eight minutes. I start with the sample size and go through to reproducibility, and I will open the CONSORT items whenever you want them.",
        after: "Good. Then let me start with the sample size.",
        chips: [
          "Show me more of the CONSORT 2025 items",
          "Why is the source of the effect size a problem?",
          "How did the prior SAPs handle it?",
          "Where does the review opinion go?"
        ],
        qa: [
          { keys: ["deadline", "due", "when", "date"], a: "The review is due on 15 December 2026, and the letter goes to the editorial board of the Korean Journal of Health Sciences." },
          { keys: ["sample", "64", "effect size", "power", "attrition"], a: "The draft proposes 64 per arm, assuming a 0.5 SD difference between arms, 80% power and 15% attrition. The problem is where those assumptions come from: protocol v3 and the SAP differ in part, and the confidence interval of the effect size is missing. The three prior SAPs also require the source and interval to be stated together." },
          { keys: ["interim", "alpha", "stopping", "monitoring", "obrien", "o'brien"], a: "The SAP plans one interim analysis but has no alpha spending function. The prior SAPs and CONSORT 2025 require an alpha spending function and stopping rules. An O'Brien–Fleming boundary table by information fraction, plus a plan for an independent data monitoring committee, is what makes type I error control explainable." },
          { keys: ["missing", "complete case", "imputation", "mar"], a: "The SAP only says missing data will be handled by complete-case analysis. The missingness assumption and a sensitivity analysis are absent. CONSORT 2025 requires the number missing and the method to be reported. You could put multiple imputation under a MAR assumption as the primary analysis and complete-case as a sensitivity analysis." },
          { keys: ["multiple", "secondary", "adjust", "holm", "hierarch"], a: "There are four secondary endpoints and no adjustment plan. The hierarchy between primary and secondary should be visible in the SAP. Hierarchical testing or Holm adjustment, with unadjusted results labelled exploratory, is what keeps this out of trouble in review." },
          { keys: ["reproduc", "code", "registration", "open", "data"], a: "Reproducibility review has been tightened, but the SAP has no plan to release the analysis code or the analysis dataset. Recording the code, the analysis data dictionary, and whether and when the SAP was pre-registered matches the CONSORT 2025 items." },
          { keys: ["where", "used", "reflect", "reply", "deliverable", "submit"], a: "The review goes to the editorial board by 15 December. It is organised into sample size and interim analysis, missing data and multiplicity, and reproducibility, with statements and literature tagged to each point." }
        ],
        fallback: "What I have read is protocol v3, the SAP draft, three prior SAPs and the CONSORT 2025 statistical items. Ask within that range and I will answer; I will not invent a number the source does not carry."
      },
      questions: {
        r1: {
          field: "1. Sample size",
          short: "Sample size",
          brief: "The SAP proposes 64 per arm, assuming a 0.5 SD difference, 80% power and 15% attrition. The source of those assumptions differs in part from the protocol.",
          q: "Which assumption behind the sample size should be checked first?",
          guess: "That the source of the 0.5 SD effect size and the attrition assumption are the key points",
          intent: "To check how well the sample-size basis is supported.",
          claims: ["Source of the effect size unclear", "Basis for 15% attrition", "80% power by convention"],
          reflect: "I take it that the source of the effect size must be checked first.",
          transcript: "Where the 0.5 SD comes from is the first thing. If it comes from earlier work, that study's confidence interval should be stated with it. The 15% attrition also needs a basis given this intervention."
        },
        r2: {
          field: "2. Interim analysis",
          short: "Interim analysis",
          brief: "The SAP plans one interim analysis but names no alpha spending function. The timing of the interim look and the stopping rules have to be set together.",
          q: "How should the alpha spending and the stopping rules be presented?",
          guess: "That an O'Brien–Fleming approach and an independent monitoring committee are needed",
          intent: "To check the basis for type I error control.",
          claims: ["O'Brien–Fleming", "Information-fraction boundaries", "Independent monitoring committee"],
          reflect: "I have it as stating the alpha spending function and an independent monitoring committee.",
          transcript: "O'Brien–Fleming is the safe choice, with boundary values given in a table by information fraction in advance. Write down stopping rules for both benefit and futility, and set up an independent monitoring committee.",
          pushback: { persona: "A journal statistics reviewer", text: "Many studies plan an interim analysis and then never run one. How would you answer the objection that planning it is not enough?" }
        },
        r3: {
          field: "3. Missing data",
          short: "Missing data",
          brief: "The SAP only says missing data will be handled by complete-case analysis. A missingness assumption and a sensitivity analysis are absent.",
          q: "How should the missingness assumption and the sensitivity analysis be shored up?",
          guess: "That multiple imputation under MAR plus complete-case analysis is needed",
          intent: "To secure the robustness of the results.",
          claims: ["State the MAR assumption", "Multiple imputation, 20 sets", "Sensitivity analysis alongside"],
          reflect: "I have it as presenting the MAR assumption and a sensitivity analysis together.",
          transcript: "State the MAR assumption, make multiple imputation the primary analysis and complete-case the sensitivity analysis. List the variables in the imputation model in a table as well, or it cannot be reproduced."
        },
        r4: {
          field: "4. Multiplicity",
          short: "Multiplicity",
          brief: "There are four secondary endpoints and no adjustment plan. The hierarchy of primary and secondary endpoints has to be visible in the report.",
          q: "How should multiplicity across the secondary endpoints be handled?",
          guess: "That hierarchical testing or Holm adjustment is appropriate",
          intent: "To keep the interpretation consistent.",
          claims: ["Hierarchical testing", "Holm adjustment", "Exploratory results labelled"],
          reflect: "I will put it as hierarchical testing with exploratory results labelled.",
          transcript: "Test the secondary endpoints hierarchically only when the primary is significant; otherwise use an adjustment such as Holm and label the results exploratory. Picking only the significant ones without adjustment gets caught in review at once."
        },
        r5: {
          field: "5. Reporting",
          short: "Reporting",
          brief: "The SAP has no plan for releasing the analysis code or the analysis dataset, and the reproducibility review has been tightened.",
          q: "What else should the SAP record for reproducibility?",
          guess: "That the analysis code and the analysis data dictionary should be released together",
          intent: "To meet the submission rules and the reproducibility standard.",
          claims: ["Release the analysis code", "Data dictionary", "Register before analysis"],
          reflect: "I have it as recording the code, the data dictionary and the pre-registration.",
          transcript: "Submit the analysis code together with the analysis data dictionary. If possible, register the SAP before analysis and state the date in the text; that helps in reproducibility review."
        }
      },
      refs: {
        ref1: { kind: "Precedent", label: "Three prior SAPs", head: "Standard items for an RCT statistical analysis plan", body: "The sample-size calculation states the source of the effect size together with its confidence interval; where there is an interim analysis, the alpha spending function and stopping rules are stated.", highlight: "alpha spending function and stopping rules", note: "A demo summary." },
        ref2: { kind: "Guideline", label: "CONSORT 2025 · statistical items", head: "Reporting checklist", body: "Report the number of missing values and the handling method, multiplicity adjustment and whether the analysis code is released. State whether the plan was pre-registered and when.", highlight: "whether the analysis code is released", note: "A demo summary." }
      }
    },

    ja: {
      sector: "学術・研究",
      parse: [
        { label: "文書構造の解析", detail: "表5個・脚注7個" },
        { label: "設問・記入項目の正規化", detail: "検討項目5個" },
        { label: "背景資料の接続", detail: "先行SAP 3件・CONSORT 1件" }
      ],
      opening: "無作為化比較試験の統計解析計画の事前検討です。プロトコルとSAP草案を読み、標本数・中間解析・欠測値・多重比較・報告項目の五つに整理しました。約8分の見込みです。",
      briefing: {
        greet: "こんにちは。本日の検討を一緒に整理するAIインタビュアーです。最初の質問の前に、この検討がなぜ依頼されたのか、私が何を読んだのかを先に説明します。",
        why: [
          "大韓保健医学会誌の編集委員会から、投稿予定原稿の統計解析計画（SAP）を事前に検討してほしいとの依頼です。解析を始める前に設計の穴を捉える段階で、回答期限は12月15日です。",
          "SAP草案は群あたり64例、中間解析1回、完全症例解析を前提としています。問題は、仮定の出所、第一種の過誤の制御、再現性の項目が空いている点です。この三つが本日の中心です。"
        ],
        context: [
          { kind: "草案", title: "SAP草案・プロトコルv3", text: "効果量0.5 SD、検出力80%、脱落率15%で群あたり64例を提示します。ただし仮定の出所がプロトコルと一部異なり、信頼区間が抜けています。" },
          { kind: "先例", title: "先行SAP 3件", text: "標本数の算定には効果量の出所と信頼区間を、中間解析にはアルファ消費関数と中止基準を併記するよう求めた事例です。" },
          { kind: "指針", title: "CONSORT 2025・統計項目", text: "欠測の数と処理方法、多重比較の補正、解析コードの公開可否、事前登録の時点を報告するよう定めています。" }
        ],
        agenda: [
          { field: "標本数と中間解析", hint: "仮定の出所とアルファ消費・中止基準" },
          { field: "欠測値と多重比較", hint: "欠測メカニズムの仮定と副次評価項目の補正" },
          { field: "再現性", hint: "解析コード・データ定義書・事前登録" }
        ],
        timeNote: "設問は五つ、約8分です。標本数から再現性まで順に伺い、CONSORT項目の原文は必要になったときに開きます。",
        after: "はい、では標本数の設問から始めます。",
        chips: [
          "CONSORT 2025の項目をもっと見せてください",
          "なぜ効果量の出所が問題なのですか",
          "先行SAPではどう扱いましたか",
          "検討意見はどこに反映されますか"
        ],
        qa: [
          { keys: ["期限", "締切", "いつ", "日付"], a: "検討意見の提出期限は2026年12月15日です。回答書は大韓保健医学会誌の編集委員会へ提出されます。" },
          { keys: ["標本", "64", "効果量", "検出力", "脱落"], a: "SAP草案は群間差0.5 SD、検出力80%、脱落率15%を仮定して群あたり64例を提示しています。問題はこの仮定の出所です。プロトコルv3とSAPの仮定が一部異なり、効果量の信頼区間も抜けています。先行SAP 3件も、効果量の出所と信頼区間を併記するよう求めています。" },
          { keys: ["中間", "アルファ", "中止", "モニタリング", "オブライエン"], a: "SAPには中間解析1回が予定されていますが、アルファ消費関数がありません。先行SAPとCONSORT 2025の項目は、アルファ消費関数と中止基準の明記を求めます。O'Brien–Fleming方式と情報比ごとの境界値表、独立データモニタリング委員会の運営計画がそろって初めて、第一種の過誤の制御が説明できます。" },
          { keys: ["欠測", "完全症例", "補完", "mar"], a: "SAPは欠測値を「完全症例解析」で処理するとだけ書いています。欠測メカニズムの仮定と感度分析が抜けています。CONSORT 2025は欠測の数と処理方法の報告を求めます。MAR仮定のもとでの多重代入を主解析、完全症例解析を感度分析とする構成を併せて検討できます。" },
          { keys: ["多重", "副次", "補正", "holm", "階層"], a: "副次評価項目が四つあるのに補正計画がありません。主評価項目と副次項目の階層がSAPに示される必要があります。階層的検定かHolm補正を用い、補正しない結果は探索的だと明記するやり方なら、査読で問題になりません。" },
          { keys: ["再現", "コード", "登録", "公開", "データ"], a: "再現性の審査項目が強化されているのに、SAPに解析コードと解析データの公開計画がありません。解析コード、解析用データ定義書、SAPの事前登録の有無と時点を残すことがCONSORT 2025の項目に合います。" },
          { keys: ["どこ", "使", "反映", "回答", "成果物", "提出"], a: "検討意見は編集委員会へ12月15日までに提出されます。標本数・中間解析、欠測値・多重比較、再現性の三部分に整理し、各項目に発言と文献の出所を付けます。" }
        ],
        fallback: "私が読んだのはプロトコルv3、SAP草案、先行SAP 3件、CONSORT 2025の統計項目です。この範囲で答えられる質問であればおっしゃってください。原資料にない数値は確認なしにつくりません。"
      },
      questions: {
        r1: {
          field: "1. 標本数の算定",
          short: "標本数",
          brief: "SAPは群間差0.5 SD、検出力80%、脱落率15%を仮定して群あたり64例を提示します。仮定の出所がプロトコルと一部異なります。",
          q: "標本数の算定の仮定のうち、最初に確認すべきものは何ですか。",
          guess: "効果量0.5 SDの出所と脱落率の仮定が要点だという仮説",
          intent: "標本数の根拠の信頼度を確かめます。",
          claims: ["効果量の出所が不明確", "脱落率15%の根拠", "検出力80%は慣例"],
          reflect: "効果量の出所をまず確認すべきだという判断として受け取りました。",
          transcript: "効果量0.5 SDがどこから来たかが最初です。先行研究から取ったなら、その研究の信頼区間も併記すべきです。脱落率15%も、この介入の特性から根拠が要ります。"
        },
        r2: {
          field: "2. 中間解析",
          short: "中間解析",
          brief: "SAPには中間解析1回が予定されていますが、アルファ消費関数が明記されていません。中間解析の時点と中止基準を一緒に定める必要があります。",
          q: "アルファ消費の方法と中止基準はどう示すのが適切ですか。",
          guess: "O'Brien–Fleming方式と独立データモニタリング委員会の運営が必要だという仮説",
          intent: "第一種の過誤の制御の根拠を確かめます。",
          claims: ["O'Brien–Fleming", "情報比の境界値", "独立モニタリング委員会"],
          reflect: "アルファ消費関数と独立モニタリング委員会を明記する方向で整理しました。",
          transcript: "O'Brien–Flemingが無難で、情報比に応じた境界値をあらかじめ表で示すべきです。中止基準は有効性と無効性の両方を書き、独立モニタリング委員会を置くのがよいと思います。",
          pushback: { persona: "雑誌の統計査読者", text: "中間解析を計画しながら実際には行わない研究が多くあります。計画だけ立てておくのも問題になりうるという指摘にはどう答えますか。" }
        },
        r3: {
          field: "3. 欠測値の処理",
          short: "欠測値",
          brief: "SAPは欠測値を「完全症例解析」で処理するとだけ書いています。欠測メカニズムの仮定と感度分析が抜けています。",
          q: "欠測メカニズムの仮定と感度分析はどう補うべきですか。",
          guess: "MAR仮定のもとでの多重代入と完全症例解析の併用が必要だという仮説",
          intent: "結果の頑健性を確保するため。",
          claims: ["MAR仮定の明記", "多重代入20回", "感度分析の併用"],
          reflect: "MAR仮定と感度分析を併せて示す案として整理しました。",
          transcript: "MAR仮定を明記し、多重代入を主解析、完全症例解析を感度分析に置くのがよいと思います。代入モデルに含めた変数も表に残さないと再現できません。"
        },
        r4: {
          field: "4. 多重比較",
          short: "多重比較",
          brief: "副次評価項目が四つあるのに補正計画がありません。主評価項目と副次項目の階層が報告書に示される必要があります。",
          q: "副次評価項目の多重比較はどのように扱うべきですか。",
          guess: "階層的検定またはHolm補正が適切だという仮説",
          intent: "解釈の一貫性を確保するため。",
          claims: ["階層的検定", "Holm補正", "探索的結果の区別"],
          reflect: "階層的検定と探索的結果の区別で整理します。",
          transcript: "主評価項目が有意なときだけ副次項目を階層的に検定し、そうでなければHolmのような補正を使ったうえで探索的結果だと明記すべきです。補正なしで有意なものだけ拾うと、査読ですぐ問題になります。"
        },
        r5: {
          field: "5. 結果の報告",
          short: "報告",
          brief: "SAPに解析コードと解析データの公開計画がありません。再現性の審査項目が強化されています。",
          q: "再現性のためにSAPに何を残すべきですか。",
          guess: "解析コードと解析用データ定義書を併せて公開すべきだという仮説",
          intent: "投稿規定と再現性基準を満たすため。",
          claims: ["解析コードの公開", "データ定義書", "解析前の登録"],
          reflect: "コード・データ定義書・事前登録を残す方向で整理しました。",
          transcript: "解析コードと解析用データ定義書を一緒に出すのがよいと思います。可能ならSAPを解析前に登録し、その時点を本文に書けば再現性審査で有利です。"
        }
      },
      refs: {
        ref1: { kind: "先例", label: "先行SAP 3件", head: "無作為化比較試験SAPの標準項目", body: "標本数の算定には効果量の出所と信頼区間を併記し、中間解析がある場合はアルファ消費関数と中止基準を明記する。", highlight: "アルファ消費関数と中止基準", note: "デモ用の要約です。" },
        ref2: { kind: "指針", label: "CONSORT 2025・統計項目", head: "結果報告チェックリスト", body: "欠測の数と処理方法、多重比較の補正、解析コードの公開可否を報告する。事前登録の有無と登録時点も併記する。", highlight: "解析コードの公開可否", note: "デモ用の要約です。" }
      }
    }
  },

  /* ── industry · regulation ──────────────────────────────────── */
  industry: {
    en: {
      sector: "Industry · regulation",
      parse: [
        { label: "Document structure", detail: "Scanned · 12 pages OCR" },
        { label: "Review items normalised", detail: "5 advisory points" },
        { label: "Background linked", detail: "2 guidelines · 3 similar approvals" }
      ],
      opening: "This is a review of the clinical trial design for a digital therapeutic. I read the scanned request and sorted it into five items: indication, control arm, adherence, safety and the regulatory path. About nine minutes.",
      briefing: {
        greet: "Good afternoon. I am the AI interviewer who will put this consultation together with you. Before the first question, let me explain where this trial design stands and what I have read.",
        why: [
          "MediCube Labs wants a review of the clinical trial design for a digital therapeutic intended to improve depressive symptoms. I read the 12-page scanned request by OCR and checked it against the protocol summary. The reply is due on 18 December.",
          "The request takes the 8-week change in PHQ-9 as the primary endpoint and proposes a waiting-list control. The device is not yet approved, so the order of the trial approval and the regulatory consultation also has to be settled."
        ],
        context: [
          { kind: "Guideline", title: "Clinical evaluation guideline for digital therapeutics", text: "Effects should be interpreted alongside exposure, and where a waiting-list control is used, the risk of overestimating the effect size must be stated as a limitation." },
          { kind: "Guideline", title: "SaMD review guidance", text: "A pre-submission consultation can confirm the review position on the indication, endpoints and control design before approval." },
          { kind: "Draft", title: "Request and protocol summary", text: "Adherence is to be measured by self-report, and the safety monitoring and regulatory consultation plans are still blank." }
        ],
        agenda: [
          { field: "Indication and endpoint", hint: "whether 8-week PHQ-9 can be primary, and on what basis" },
          { field: "Control arm and regulatory path", hint: "whether the waiting-list control has to change, and the order of consultations" },
          { field: "Adherence and safety", hint: "log-based exposure and a weekly safety check" }
        ],
        timeNote: "There are five questions, about nine minutes. I go from design issues to the regulatory path, and I will open the guideline text whenever you want it.",
        after: "Good. Then let me start with the endpoint.",
        chips: [
          "Show me more of the guideline text",
          "Why is a waiting-list control a problem?",
          "What has to happen before approval?",
          "Where is the consultation result used?"
        ],
        qa: [
          { keys: ["deadline", "due", "when", "date"], a: "The reply is due on 18 December 2026 and goes to MediCube Labs. As I read the request, the review is meant to be reflected before the trial application is approved." },
          { keys: ["endpoint", "phq", "8 weeks", "primary", "duration"], a: "The request sets improvement of depressive symptoms as the indication and the change in PHQ-9 as the primary endpoint. But the basis for an 8-week intervention is not in the request. The digital therapeutic guideline requires effects to be read alongside exposure, so the 8-week basis and an exposure measure have to be presented together." },
          { keys: ["control", "waiting", "attention", "active", "blinding"], a: "The request proposes a waiting-list control. The guideline requires the risk of overestimating the effect to be stated as a limitation when one is used. An active control brings a non-inferiority design and a heavier sample size, which is a costly choice for a developer. The second question today asks about this." },
          { keys: ["adherence", "safety", "log", "monitoring"], a: "The request plans to measure adherence by self-report. In digital interventions, log-based exposure and self-report diverge widely, so both should run together. For safety, I would put a weekly check and a serious adverse event reporting procedure into the protocol." },
          { keys: ["regulatory", "approval", "pre-submission", "consultation", "samd"], a: "The device is not yet approved and the request has no regulatory consultation plan. The SaMD guidance says a pre-submission consultation can confirm the review position on the indication, endpoints and control design. Booking that consultation before the trial approval reduces risk to the development timeline." },
          { keys: ["schedule", "cost", "budget", "how much", "timeline"], a: "The request and protocol summary carry no schedule or cost plan. In what I read, only the five design issues are established. Cost depends on the sample size and control arm once the design is fixed, so it is safer to state it conditionally in the letter after today's answers." },
          { keys: ["where", "used", "reflect", "reply", "deliverable"], a: "The letter is assembled to the five items in the request and submitted to MediCube Labs by 18 December. It is organised into endpoint and control arm, then adherence, safety and the regulatory path, with quotations tagged as guideline or spoken." }
        ],
        fallback: "What I have read is the 12-page scanned request, the protocol summary, the digital therapeutic clinical evaluation guideline and the SaMD review guidance. Ask within that range and I will answer; I will not invent a figure the source does not carry."
      },
      questions: {
        i1: {
          field: "1. Indication and endpoint",
          short: "Endpoint",
          brief: "The request sets improvement of depressive symptoms as the indication and the change in PHQ-9 as the primary endpoint. The basis for the 8-week duration is not clear.",
          q: "How should the primary endpoint and the observation period be set?",
          guess: "That 8-week PHQ-9 change as primary and 4 weeks as secondary is the right design",
          intent: "To fix an endpoint that will survive regulatory submission.",
          claims: ["PHQ-9 as primary", "Strengthen the 8-week basis", "4 weeks as secondary"],
          reflect: "I take it as 8 weeks primary and 4 weeks secondary.",
          transcript: "PHQ-9 change as primary is fine, but the 8-week basis has to come from earlier work. Put week 4 as secondary, and check maintenance once at week 12 after the intervention ends."
        },
        i2: {
          field: "2. Control arm",
          short: "Control arm",
          brief: "The request proposes a waiting-list control. In digital interventions, a waiting-list control can overestimate the effect size.",
          q: "Which control design is appropriate, and how far can blinding go?",
          guess: "That an active or attention control is needed instead of a waiting list",
          intent: "To keep the effect size interpretable.",
          claims: ["Limits of a waiting-list control", "Attention control recommended", "Blinded assessment"],
          reflect: "You pointed to the overestimation risk of a waiting-list control and to blinded assessment.",
          transcript: "A waiting list can overstate the effect, so use an attention or active control where possible. Participant blinding is hard, but assessor blinding is essential. Controlling exposure through app logs makes the interpretation far steadier.",
          pushback: { persona: "A regulatory reviewer", text: "An active control may bring a request for a non-inferiority design, which greatly increases the sample size. Is there an alternative a small company can carry?" }
        },
        i3: {
          field: "3. Adherence and safety",
          short: "Adherence",
          brief: "Adherence is to be measured by self-report. In digital interventions, log-based exposure and self-report diverge widely.",
          q: "Which measures should monitor adherence and safety?",
          guess: "That log-based exposure of at least 70% plus a weekly safety check is needed",
          intent: "To secure evidence of intervention fidelity and safety.",
          claims: ["Log-based exposure", "Self-report alongside", "Weekly safety check"],
          reflect: "I have it as log and self-report together, with a weekly safety check.",
          transcript: "Look at log-based exposure and self-report together. Set 70% exposure as the minimum, and put a weekly check and a serious adverse event reporting procedure into the protocol."
        },
        i4: {
          field: "4. Regulatory path",
          short: "Regulatory path",
          brief: "The device is not yet approved, and the trial approval and the approval strategy have to be planned together. The request has no regulatory consultation plan.",
          q: "In what order should the developer consult the regulator before approval?",
          guess: "That a pre-submission consultation and a check of approval requirements come before the trial approval",
          intent: "To reduce regulatory risk to the development timeline.",
          claims: ["Pre-submission consultation", "Trial approval", "Approval requirements first"],
          reflect: "I have it as consultation and requirements first, in that order.",
          transcript: "Confirm the endpoints and control arm in a pre-submission consultation before the trial approval. Getting the approval requirements early also cuts the cost of changing the design later."
        },
        i5: {
          field: "5. Overall recommendation",
          short: "Recommendation",
          brief: "Taken together, the first four items call for a recommendation that weighs the development timeline and the regulatory risk.",
          q: "What is the one thing to change first in this trial design?",
          guess: "That changing the control arm to an attention control comes first",
          intent: "To fix the letter's conclusion in one sentence.",
          claims: ["Change the control arm first", "Keep the endpoint", "Consult the regulator early"],
          reflect: "I have it as changing the control arm first.",
          transcript: "I recommend changing the control arm to an attention control first. The endpoint can stay; book the pre-submission consultation early instead, to cut the cost of design changes."
        }
      },
      refs: {
        ref1: { kind: "Guideline", label: "Clinical evaluation guideline for digital therapeutics", head: "Endpoint and control design", body: "The effect of a digital intervention shall be interpreted alongside exposure, and where a waiting-list control is used, the possibility of overestimating the effect size is stated as a limitation.", highlight: "possibility of overestimating", note: "A demo summary." },
        ref2: { kind: "Guideline", label: "SaMD review guidance", head: "Trial approval procedure", body: "A pre-submission consultation can confirm the review position on the indication, endpoints and control design.", highlight: "pre-submission consultation", note: "A demo summary." }
      }
    },

    ja: {
      sector: "産業・規制",
      parse: [
        { label: "文書構造の解析", detail: "スキャン・OCR 12頁" },
        { label: "設問・記入項目の正規化", detail: "諮問項目5個" },
        { label: "背景資料の接続", detail: "ガイドライン2件・類似許可例3件" }
      ],
      opening: "デジタル治療機器の臨床試験設計の諮問です。スキャンされた依頼書を読み、適応症・対照群・遵守度・安全性・規制経路の五項目に整理しました。約9分の見込みです。",
      briefing: {
        greet: "こんにちは。本日の諮問を一緒に整理するAIインタビュアーです。最初の質問の前に、この試験設計がどの段階にあり、私が何を読んだのかを先に説明します。",
        why: [
          "メディキューブラボが、うつ症状の改善を目的とするデジタル治療機器の臨床試験設計について検討を求めています。スキャンされた依頼書12頁をOCRで読み、プロトコル要約とあわせて確認しました。回答期限は12月18日です。",
          "依頼書はPHQ-9の8週間の変化を主要評価項目に置き、待機リスト対照を提案しています。まだ承認前のため、臨床試験計画の承認と規制協議の順序もあわせて決める必要があります。"
        ],
        context: [
          { kind: "ガイド", title: "デジタル治療機器の臨床評価ガイドライン", text: "効果は曝露量とあわせて解釈するよう定め、待機リスト対照を用いる場合は効果量の過大推定の可能性を限界として記載するよう求めています。" },
          { kind: "ガイド", title: "SaMD 承認審査指針", text: "承認前の事前相談で、適応症・評価項目・対照群の設計について審査の方向性を確認できると案内しています。" },
          { kind: "草案", title: "依頼書・プロトコル要約", text: "遵守度は自己申告で測る計画で、安全性モニタリングと規制協議の計画はまだ空いています。" }
        ],
        agenda: [
          { field: "適応症と評価項目", hint: "PHQ-9の8週間を主要に置けるか、根拠はあるか" },
          { field: "対照群と規制経路", hint: "待機リスト対照を変えるべきか、事前相談の順序" },
          { field: "遵守度と安全性", hint: "ログ基準の曝露量と週次の安全確認" }
        ],
        timeNote: "設問は五つ、約9分です。設計の論点から規制経路まで伺い、ガイドラインの原文は必要になったときに開きます。",
        after: "はい、では評価項目の設問から始めます。",
        chips: [
          "ガイドラインの原文をもっと見せてください",
          "待機リスト対照はなぜ問題なのですか",
          "承認前に何から始めるべきですか",
          "諮問の結果はどこに使われますか"
        ],
        qa: [
          { keys: ["期限", "締切", "いつ", "日付"], a: "回答期限は2026年12月18日です。回答書はメディキューブラボへ提出されます。依頼書からは、臨床試験計画の承認前にこの検討を反映したい意図が読み取れました。" },
          { keys: ["評価項目", "phq", "8週", "主要", "期間"], a: "依頼書はうつ症状の改善を適応症とし、PHQ-9の変化を主要評価項目に置いています。ただ介入期間8週間の根拠が依頼書の中にありません。デジタル治療機器の臨床評価ガイドラインは効果を曝露量とあわせて解釈するよう求めていますので、8週間の根拠と曝露量の指標を一緒に示す必要があります。" },
          { keys: ["対照", "待機", "注意", "実薬", "盲検"], a: "依頼書は待機リスト対照を提案しています。ガイドラインは、待機リスト対照を用いる場合は効果量の過大推定の可能性を限界として書くよう求めています。実薬対照にすると非劣性設計と標本数の負担が生じるので、開発者にとっては負担の大きい選択です。本日の二番目の設問でこの点を伺います。" },
          { keys: ["遵守", "安全", "ログ", "モニタリング"], a: "依頼書は遵守度を自己申告で測る計画です。デジタル介入ではログ基準の曝露量と自己申告の隔たりが大きいため、両方を併用すべきです。安全性は週次の確認と重大な有害事象の報告手続をプロトコルに入れる方向で検討します。" },
          { keys: ["規制", "承認", "事前", "相談", "認可", "samd"], a: "機器はまだ承認前で、依頼書に規制協議の計画がありません。SaMD承認審査指針は、承認前の事前相談で適応症・評価項目・対照群の設計について審査の方向性を確認できると案内しています。臨床試験計画の承認前に事前相談を設定する順序が、開発日程のリスクを下げます。" },
          { keys: ["日程", "費用", "予算", "いくら", "期間"], a: "依頼書とプロトコル要約には日程と費用の計画がありません。私が読んだ範囲では設計の論点五つだけが確認できます。費用は設計が決まった後に標本数と対照群の方式で変わるため、本日の回答を聞いてから回答書に条件付きで書くのが安全です。" },
          { keys: ["どこ", "使", "反映", "回答", "成果物"], a: "回答書は依頼書に書かれた五項目に合わせて12月18日までにメディキューブラボへ提出されます。評価項目・対照群と、遵守度・安全性・規制経路の二部分に整理し、引用はガイドラインと発言に区別します。" }
        ],
        fallback: "私が読んだのは、スキャンされた依頼書12頁、プロトコル要約、デジタル治療機器の臨床評価ガイドライン、SaMD承認審査指針です。この範囲で答えられる質問であればおっしゃってください。原文にない数値は確認なしにつくりません。"
      },
      questions: {
        i1: {
          field: "1. 適応症と評価項目",
          short: "評価項目",
          brief: "依頼書はうつ症状の改善を適応症とし、PHQ-9の変化を主要評価項目に置いています。介入期間8週間の根拠は明らかではありません。",
          q: "主要評価項目と観察期間はどう設定するのが適切ですか。",
          guess: "PHQ-9の8週間の変化を主要、4週を副次に置く設計が適切だという仮説",
          intent: "規制提出に耐える評価項目を決めるため。",
          claims: ["PHQ-9を主要に", "8週間の根拠補強", "4週を副次に"],
          reflect: "8週を主要、4週を副次に置く設計として受け取りました。",
          transcript: "PHQ-9の変化を主要に置くのは問題ありませんが、8週間の根拠は先行研究から取るべきです。4週目は副次に置き、介入終了後の維持効果を12週に一度見るのがよいと思います。"
        },
        i2: {
          field: "2. 対照群の設計",
          short: "対照群",
          brief: "依頼書は待機リスト対照を提案しています。デジタル介入では待機リスト対照が効果量を過大推定しうるという指摘があります。",
          q: "対照群はどの方式が適切で、盲検はどこまで可能ですか。",
          guess: "待機リストの代わりに実薬対照または注意対照が必要だという仮説",
          intent: "効果量の解釈可能性を確保するため。",
          claims: ["待機リスト対照の限界", "注意対照の勧め", "評価者の盲検"],
          reflect: "待機リスト対照の過大推定の危険と評価者の盲検を指摘されました。",
          transcript: "待機リスト対照は効果が過大評価されうるので、可能なら注意対照か実薬対照を勧めます。参加者の盲検は難しくても、評価者の盲検は必ず行うべきです。アプリの利用ログで曝露量を統制すれば、解釈はずっと安定します。",
          pushback: { persona: "規制審査の実務者", text: "実薬対照にすると非劣性設計を求められ、標本数が大きく増えます。スタートアップが耐えられる代案はありますか。" }
        },
        i3: {
          field: "3. 遵守度と安全性",
          short: "遵守度",
          brief: "遵守度は自己申告で測る計画です。デジタル介入ではログ基準の曝露量と自己申告の隔たりが大きく出ます。",
          q: "遵守度と安全性はどの指標でモニタリングすべきですか。",
          guess: "ログ基準の曝露量70%以上と週次の安全確認が必要だという仮説",
          intent: "介入の忠実性と安全性の根拠を確保するため。",
          claims: ["ログ基準の曝露量", "自己申告の併用", "週次の安全確認"],
          reflect: "ログと自己申告を併用し、週次の安全確認を置く案として整理しました。",
          transcript: "ログ基準の曝露量と自己申告を一緒に見るべきです。曝露量70%を最低基準に置き、安全性は週次の確認と重大な有害事象の報告手続をプロトコルに入れてください。"
        },
        i4: {
          field: "4. 規制経路",
          short: "規制経路",
          brief: "機器はまだ承認前で、臨床試験計画の承認と承認戦略を一緒に立てる必要があります。依頼書に規制協議の計画がありません。",
          q: "承認前に規制当局とどの順序で協議するのがよいですか。",
          guess: "臨床試験計画の承認前に事前相談と承認要件の確認が必要だという仮説",
          intent: "開発日程の規制リスクを下げるため。",
          claims: ["事前相談", "臨床試験計画の承認", "承認要件の事前確認"],
          reflect: "事前相談と承認要件の確認を先に置く順序として整理しました。",
          transcript: "臨床試験計画の承認前に、事前相談で評価項目と対照群を確認するのがよいと思います。承認要件も先に受け取っておけば、後で設計を変える費用を減らせます。"
        },
        i5: {
          field: "5. 総合勧告",
          short: "総合勧告",
          brief: "四つの項目を総合し、開発日程と規制リスクをあわせて考えた勧告が必要です。",
          q: "今回の試験設計で最初に変えるべき一点は何ですか。",
          guess: "対照群を注意対照に変えるのが優先だという仮説",
          intent: "回答書の結論を一文で確定します。",
          claims: ["対照群を優先して変更", "評価項目は維持", "規制の事前相談"],
          reflect: "対照群の設計を最優先で変える案として整理しました。",
          transcript: "対照群を注意対照に変えることを最初に勧めます。評価項目は維持してよく、代わりに規制の事前相談を先に設定して、設計変更の費用を減らしてください。"
        }
      },
      refs: {
        ref1: { kind: "ガイドライン", label: "デジタル治療機器の臨床評価ガイドライン", head: "評価項目・対照群の設計", body: "デジタル介入の効果は曝露量とあわせて解釈しなければならず、待機リスト対照を用いる場合は効果量の過大推定の可能性を限界として記載する。", highlight: "過大推定の可能性", note: "デモ用の要約です。" },
        ref2: { kind: "ガイドライン", label: "SaMD 承認審査指針", head: "臨床試験計画の承認手続", body: "承認前の事前相談により、適応症、評価項目、対照群の設計について審査の方向性を確認できる。", highlight: "事前相談", note: "デモ用の要約です。" }
      }
    }
  },

  /* ── pasted request (no source documents) ───────────────────── */
  generic: {
    en: {
      sector: "Plain text",
      parse: [
        { label: "Question structure", detail: "4 questions extracted" },
        { label: "Request details", detail: "institution · deadline · ask" },
        { label: "Background linked", detail: "no sources · general principle" }
      ],
      opening: "I have read the request you pasted, and sorted the background and the issues into four questions. With no sources attached, I will ask on general principle. About seven minutes.",
      briefing: {
        greet: "Good afternoon. I am the AI interviewer who prepared this interview from the request you pasted. Before the questions, let me say how I read it.",
        why: [
          "The text carries a conclusion and a list of asks, but almost nothing on which decision sits behind it. Nor does it name the institution or a deadline.",
          "So I will ask four questions on general principle only. If a source turns up, I will attach the article or precedent then."
        ],
        context: [
          { kind: "Request", title: "What is established", text: "Four asks are numbered. The sources, the receiving office and the deadline are not established." },
          { kind: "Source", title: "No attachments or references", text: "I will not cite a statute or a precedent; the answers rest on general principle and on what the text says." }
        ],
        agenda: [
          { field: "Why it was asked", hint: "which decision the request sits in front of" },
          { field: "The core judgment", hint: "possible under current rules, or a separate basis needed" },
          { field: "Premises and exceptions", hint: "where this judgment does not hold" }
        ],
        timeNote: "Four questions, about seven minutes. Anything the text does not establish I will leave in the letter as ‘to be confirmed’.",
        after: "Good. Then let me start with the background.",
        chips: [
          "Which material would help you most?",
          "What form does the reply letter take?",
          "How are the unconfirmed parts marked?"
        ],
        qa: [
          { keys: ["deadline", "due", "when", "date"], a: "The text gives no deadline. Tell me one and I will align the letter's date and the assembly order. For now I will draft it with the deadline left unstated." },
          { keys: ["material", "reference", "document", "source", "attach"], a: "Apart from the pasted text there is no attachment. A relevant article, an internal review note, or a record of a similar case would make the letter's basis much firmer. For now I will answer from general principle and the text alone, and leave any citation as ‘to be confirmed’." },
          { keys: ["form", "format", "document", "output", "letter"], a: "With no original form, the letter is a standalone document: document number, addressee, sender, date, review opinion, conclusion. It can be switched between official, academic and bullet-point tones." },
          { keys: ["confirm", "mark", "unknown", "blank"], a: "Institutions, dates and figures the text does not carry are not invented; they are marked ‘to be confirmed’. What you say and what I infer are also marked apart, so you can check before sending." },
          { keys: ["time", "length", "questions", "how long"], a: "Four questions, about seven minutes, in the order background, core judgment, exceptions, conclusion." }
        ],
        fallback: "The text establishes only the four asks. Give me the institution, the deadline or the sources and I will widen the answer to that range; anything unknown stays as ‘to be confirmed’."
      },
      questions: {
        g1: {
          field: "1. Background",
          short: "Background",
          brief: "The text carries a conclusion and almost no background. Which decision this consultation sits in front of has to be established first, or the answers will miss the point.",
          q: "Which decision was this consultation requested ahead of?",
          guess: "That it is a review before deciding whether to introduce the scheme",
          intent: "To fix the focus of the answers.",
          claims: ["Stage of the decision", "Stakeholders", "Timeline"],
          reflect: "I take it as a review before the decision to introduce the scheme.",
          transcript: "I read it as still before the decision, at the stage of judging whether to introduce it. The stakeholders look like the internal desk and an outside council."
        },
        g2: {
          field: "2. Core judgment",
          short: "Core judgment",
          brief: "The heart of the text is whether current rules are enough or a separate basis is needed. The character of the rule has to be established before an answer holds.",
          q: "Can this be judged under current rules alone, or is a separate basis needed?",
          guess: "That the principle holds under current rules but the detailed procedure needs work",
          intent: "To set the level of the basis.",
          claims: ["Current rules apply", "Detailed procedure to be filled", "No separate basis needed"],
          reflect: "The principle holds under current rules and only the procedure needs filling.",
          transcript: "The principle stands on current rules; only the detailed procedure needs supplementing. I do not see a need to create a new basis."
        },
        g3: {
          field: "3. Premises and exceptions",
          short: "Exceptions",
          brief: "Applying a general principle easily misses exceptions. Naming the special cases in advance raises the letter's credibility.",
          q: "In what exceptional situation would this judgment not hold?",
          guess: "That a dispute over authority between stakeholders would be an exception",
          intent: "To make the scope of the answer explicit.",
          claims: ["Exception where authority is disputed", "Re-review where material is missing", "Staged application under time pressure"],
          reflect: "I have disputes over authority and missing material as the exceptions.",
          transcript: "If authority is disputed or the basic material is missing, the judgment does not hold. Apply it in stages then, and come back for another review."
        },
        g4: {
          field: "4. Conclusion",
          short: "Conclusion",
          brief: "The earlier answers come together in a one-sentence recommendation.",
          q: "If you had to put the recommendation in one sentence, what would it be?",
          guess: "Apply current rules, fill in the procedure, re-review in the exceptions",
          intent: "To fix the conclusion cell of the letter.",
          claims: ["Apply current rules", "Fill in the procedure", "Re-review exceptions"],
          reflect: "I will put it as current rules, detailed supplement, re-review on exceptions.",
          transcript: "Proceed on current rules, fill in the detailed procedure, and come back for review in the exceptional cases."
        }
      }
    },

    ja: {
      sector: "一般テキスト",
      parse: [
        { label: "設問の構造化", detail: "設問4個を抽出" },
        { label: "依頼情報の整理", detail: "機関・期限・依頼事項" },
        { label: "背景資料の接続", detail: "参考資料なし・一般原則を適用" }
      ],
      opening: "貼り付けていただいた依頼文を読みました。背景と論点を整理して四つに分けました。資料がないため、一般原則に基づいて伺います。約7分の見込みです。",
      briefing: {
        greet: "こんにちは。貼り付けていただいた依頼文からインタビューを準備したAIインタビュアーです。質問の前に、この依頼文をどう読んだかを先に説明します。",
        why: [
          "依頼文には結論と依頼事項だけがあり、どの決定を前に出された諮問なのかという背景の説明がほとんどありません。依頼機関と回答期限も書かれていません。",
          "そこで一般原則に基づいて四つだけ伺う予定です。資料が確認できたら、そのとき条文や先例を付けます。"
        ],
        context: [
          { kind: "依頼文", title: "確認できた内容", text: "依頼事項四つが番号で整理されています。ただし根拠資料、提出先、期限は確認できません。" },
          { kind: "資料", title: "添付・参考資料なし", text: "法令の条文や先例を引用せず、一般原則と依頼文に書かれた内容だけで答えます。" }
        ],
        agenda: [
          { field: "依頼の背景", hint: "どの決定を前に出された諮問か" },
          { field: "核心の判断", hint: "現行基準で可能か、別の根拠が要るか" },
          { field: "前提と例外", hint: "この判断が成り立たない状況" }
        ],
        timeNote: "設問は四つ、約7分です。背景が確認できない部分は回答書に「確認が必要」として残します。",
        after: "はい、では依頼の背景から伺います。",
        chips: [
          "どんな資料を足すとよいですか",
          "回答書はどんな形式になりますか",
          "未確認の部分はどう表示されますか"
        ],
        qa: [
          { keys: ["期限", "締切", "いつ", "日付"], a: "依頼文に回答期限が書かれていません。期限を教えていただければ、回答書の日付と作成順序を合わせます。今は期限未記載のまま作成します。" },
          { keys: ["資料", "参考", "文書", "原文", "添付"], a: "貼り付けていただいた依頼文のほかに添付資料はありません。関連する法令の条文や内部検討資料、以前に似た案件を処理した記録があれば、回答書の根拠はずっと強くなります。今は一般原則と依頼文だけで答え、引用が必要な部分は「確認が必要」として残します。" },
          { keys: ["形式", "様式", "文書", "出力", "回答書"], a: "原本様式がないため、独立した回答書にします。文書番号・受信・発信・日付・検討意見・結論で構成し、公文体・学術体・箇条書きの三つのトーンに切り替えられます。" },
          { keys: ["確認", "表示", "未確認", "空欄"], a: "依頼文にない機関名、期限、数値は作り上げず「確認が必要」と表示します。回答から出た内容と私が補った推論も区別して示しますので、送付前にご確認ください。" },
          { keys: ["時間", "分量", "設問", "どのくらい"], a: "設問は四つ、約7分です。背景、核心の判断、例外、結論の順に伺います。" }
        ],
        fallback: "依頼文から確認できたのは依頼事項四つだけです。機関、期限、根拠資料を教えていただければその範囲まで答えを広げ、わからない部分は「確認が必要」として残します。"
      },
      questions: {
        g1: {
          field: "1. 依頼の背景",
          short: "依頼の背景",
          brief: "依頼文には結論だけがあり、背景の説明がほとんどありません。どの意思決定を前に出された諮問なのかを先に確認しないと、答えの焦点が合いません。",
          q: "この諮問は、どの決定を前に依頼されたものですか。",
          guess: "制度の導入可否を決める前の段階の検討依頼だという仮説",
          intent: "回答の焦点を定めます。",
          claims: ["意思決定の段階", "関係者", "日程"],
          reflect: "制度導入前の検討段階として受け取りました。",
          transcript: "まだ決定前で、導入の可否を判断しようとする段階だと理解しました。関係者は内部の実務部署と外部の協議体程度だと思います。"
        },
        g2: {
          field: "2. 核心の判断",
          short: "核心の判断",
          brief: "依頼文の核心は「現行基準で可能か、別の根拠が必要か」です。基準の性格を確認しないと答えが立ちません。",
          q: "現行基準だけで判断できる案件ですか、別の根拠が必要ですか。",
          guess: "原則は現行基準で立ち、細部の手続は補完が必要だという仮説",
          intent: "根拠の水準を定めます。",
          claims: ["現行基準の適用可", "細部手続の補完", "別の根拠は不要"],
          reflect: "原則は現行基準で可能で、細部の手続だけ補えばよいという判断です。",
          transcript: "原則は現行基準で立ち、細部の手続だけ補えば足ります。別の根拠を新しくつくる必要まではないと思います。"
        },
        g3: {
          field: "3. 前提と例外",
          short: "前提・例外",
          brief: "一般原則を当てはめるとき、見落としやすい例外があります。特殊な状況を先に押さえておくと、回答書の信頼が上がります。",
          q: "この判断が成り立たない例外的な状況は何ですか。",
          guess: "関係者の間で権限の争いがある場合が例外になるという仮説",
          intent: "回答の適用範囲を明確にします。",
          claims: ["権限紛争時は例外", "資料不在時は再検討", "日程逼迫時は段階適用"],
          reflect: "権限の争いと資料の不在を例外として整理しました。",
          transcript: "権限の争いがある、あるいは基礎資料がない場合は、この判断は成り立ちません。そのときは段階的に適用し、改めて検討を受けてください。"
        },
        g4: {
          field: "4. 結論",
          short: "結論",
          brief: "先の回答を一文の勧告にまとめます。",
          q: "一文で勧告をまとめるなら、何になりますか。",
          guess: "現行基準の適用＋細部手続の補完＋例外時の再検討という仮説",
          intent: "回答書の結論欄を確定します。",
          claims: ["現行基準の適用", "細部手続の補完", "例外の再検討"],
          reflect: "現行基準の適用、細部の補完、例外の再検討として整理します。",
          transcript: "現行基準で進めつつ細部の手続を補い、例外的な状況では改めて検討を受けるよう、という勧告に整理します。"
        }
      }
    }
  }
};
