(()=>{"use strict";module.exports=["[project]/src/app/quiz/[id]/page.tsx [app-ssr] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "default",
    ()=>QuizAttemptPage
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/server/route-modules/app-page/vendored/ssr/react-jsx-dev-runtime.js [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$navigation$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/navigation.js [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$app$2d$dir$2f$link$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/client/app-dir/link.js [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/server/route-modules/app-page/vendored/ssr/react.js [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$supabase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/supabase.ts [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$quiz$2d$types$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/quiz-types.ts [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$score$2d$utils$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/score-utils.ts [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$quiz$2f$QuestionRenderer$2e$tsx__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/quiz/QuestionRenderer.tsx [app-ssr] (ecmascript)");
'use client';
;
;
;
;
;
;
;
;
function gradeQuestion(q, answer) {
    if (q.type === 'single') {
        const idx = q.correctIndex ?? 0;
        return {
            isCorrect: answer === idx,
            correctLabel: q.options?.[idx] ?? ''
        };
    }
    if (q.type === 'multiple') {
        const expected = [
            ...q.correctIndices ?? []
        ].sort().join(',');
        const actual = Array.isArray(answer) ? [
            ...answer
        ].sort().join(',') : '';
        return {
            isCorrect: expected === actual,
            correctLabel: (q.correctIndices ?? []).map((i)=>q.options?.[i]).join(', ')
        };
    }
    if (q.type === 'true_false') {
        return {
            isCorrect: answer === q.correctBool,
            correctLabel: q.correctBool ? 'Đúng' : 'Sai'
        };
    }
    if (q.type === 'matching') {
        const pairs = q.pairs ?? [];
        const mapVal = answer && typeof answer === 'object' ? answer : {};
        const ok = pairs.every((p, idx)=>(mapVal[idx] ?? '').trim() === p.right.trim());
        return {
            isCorrect: ok,
            correctLabel: pairs.map((p)=>`${p.left} → ${p.right}`).join(' | ')
        };
    }
    if (q.type === 'drag_fill') {
        const blanks = q.blanks ?? [];
        const arr = Array.isArray(answer) ? answer : [];
        const ok = blanks.every((b, idx)=>(arr[idx] ?? '').trim().toLowerCase() === b.trim().toLowerCase());
        return {
            isCorrect: ok,
            correctLabel: blanks.join(' | ')
        };
    }
    const accepted = (q.acceptedAnswers ?? []).map((a)=>a.trim().toLowerCase());
    const actual = typeof answer === 'string' ? answer.trim().toLowerCase() : '';
    return {
        isCorrect: accepted.includes(actual),
        correctLabel: (q.acceptedAnswers ?? []).join(' / ')
    };
}
function QuizAttemptPage() {
    const { id } = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$navigation$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useParams"])();
    const [quiz, setQuiz] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useState"])(null);
    const [studentName, setStudentName] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useState"])('');
    const [className, setClassName] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useState"])('');
    const [started, setStarted] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useState"])(false);
    const [attemptId, setAttemptId] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useState"])(null);
    const [startMs, setStartMs] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useState"])(0);
    const [answers, setAnswers] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useState"])({});
    const [submitted, setSubmitted] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useState"])(null);
    const questions = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useMemo"])(()=>(quiz?.questions ?? []).map(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$quiz$2d$types$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["normalizeQuestion"]), [
        quiz
    ]);
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useEffect"])(()=>{
        if (!id) return;
        (async ()=>{
            const { data } = await __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$supabase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["supabase"].from('quizzes').select('*').eq('id', id).single();
            if (data) setQuiz(data);
        })();
        const draftKey = `draft_quiz_${id}`;
        const saved = localStorage.getItem(draftKey);
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                if (parsed.studentName) setStudentName(parsed.studentName);
                if (parsed.className) setClassName(parsed.className);
                if (parsed.answers) setAnswers(parsed.answers);
            } catch  {}
        }
    }, [
        id
    ]);
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useEffect"])(()=>{
        if (!id) return;
        localStorage.setItem(`draft_quiz_${id}`, JSON.stringify({
            studentName,
            className,
            answers
        }));
    }, [
        id,
        studentName,
        className,
        answers
    ]);
    const handleStart = async ()=>{
        if (!quiz || !studentName.trim()) return;
        const now = Date.now();
        setStartMs(now);
        setStarted(true);
        const { data } = await __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$supabase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["supabase"].from('quiz_attempts').insert({
            quiz_id: quiz.id,
            quiz_title: quiz.title,
            student_name: studentName.trim(),
            class_name: className.trim(),
            correct_count: 0,
            total_questions: questions.length,
            score_10: 0,
            duration_seconds: 0,
            status: 'in_progress'
        }).select('id').single();
        if (data?.id) setAttemptId(data.id);
    };
    const handleSubmit = async ()=>{
        if (!quiz) return;
        const summaries = questions.map((q, idx)=>{
            const graded = gradeQuestion(q, answers[idx]);
            return {
                questionIndex: idx,
                isCorrect: graded.isCorrect,
                userAnswerLabel: JSON.stringify(answers[idx] ?? ''),
                correctAnswerLabel: graded.correctLabel
            };
        });
        const correct = summaries.filter((s)=>s.isCorrect).length;
        const total = questions.length;
        const score10 = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$score$2d$utils$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["calcScore10"])(correct, total);
        const durationSeconds = Math.max(1, Math.round((Date.now() - startMs) / 1000));
        if (attemptId) {
            await __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$supabase$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["supabase"].from('quiz_attempts').update({
                correct_count: correct,
                total_questions: total,
                score_10: score10,
                duration_seconds: durationSeconds,
                status: 'completed',
                answers_summary: summaries,
                submitted_at: new Date().toISOString()
            }).eq('id', attemptId);
        }
        localStorage.removeItem(`draft_quiz_${quiz.id}`);
        setSubmitted({
            correct,
            total,
            score10,
            summaries
        });
    };
    if (!quiz) return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("main", {
        className: "mx-auto max-w-3xl p-8 text-sm text-slate-500",
        children: "Đang tải đề..."
    }, void 0, false, {
        fileName: "[project]/src/app/quiz/[id]/page.tsx",
        lineNumber: 154,
        columnNumber: 21
    }, this);
    if (!started) {
        return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("main", {
            className: "mx-auto max-w-md px-4 py-14",
            children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: "rounded-2xl border border-slate-200 bg-white p-6 shadow-sm",
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("h1", {
                        className: "text-xl font-bold text-slate-900",
                        children: quiz.title
                    }, void 0, false, {
                        fileName: "[project]/src/app/quiz/[id]/page.tsx",
                        lineNumber: 160,
                        columnNumber: 11
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                        className: "mt-1 text-sm text-slate-500",
                        children: [
                            questions.length,
                            " câu hỏi"
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/app/quiz/[id]/page.tsx",
                        lineNumber: 161,
                        columnNumber: 11
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        className: "mt-5 space-y-3",
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("input", {
                                type: "text",
                                placeholder: "Họ và tên học sinh *",
                                value: studentName,
                                onChange: (e)=>setStudentName(e.target.value),
                                className: "w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                            }, void 0, false, {
                                fileName: "[project]/src/app/quiz/[id]/page.tsx",
                                lineNumber: 163,
                                columnNumber: 13
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("input", {
                                type: "text",
                                placeholder: "Lớp (ví dụ: 3A1)",
                                value: className,
                                onChange: (e)=>setClassName(e.target.value),
                                className: "w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                            }, void 0, false, {
                                fileName: "[project]/src/app/quiz/[id]/page.tsx",
                                lineNumber: 170,
                                columnNumber: 13
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("button", {
                                type: "button",
                                onClick: handleStart,
                                className: "w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500",
                                children: "Vào làm bài"
                            }, void 0, false, {
                                fileName: "[project]/src/app/quiz/[id]/page.tsx",
                                lineNumber: 177,
                                columnNumber: 13
                            }, this)
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/app/quiz/[id]/page.tsx",
                        lineNumber: 162,
                        columnNumber: 11
                    }, this)
                ]
            }, void 0, true, {
                fileName: "[project]/src/app/quiz/[id]/page.tsx",
                lineNumber: 159,
                columnNumber: 9
            }, this)
        }, void 0, false, {
            fileName: "[project]/src/app/quiz/[id]/page.tsx",
            lineNumber: 158,
            columnNumber: 7
        }, this);
    }
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("main", {
        className: "mx-auto max-w-3xl space-y-6 px-4 py-8",
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: "flex items-center justify-between",
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("h1", {
                                className: "text-xl font-bold text-slate-900",
                                children: quiz.title
                            }, void 0, false, {
                                fileName: "[project]/src/app/quiz/[id]/page.tsx",
                                lineNumber: 194,
                                columnNumber: 11
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                className: "text-xs text-slate-500",
                                children: [
                                    studentName,
                                    " ",
                                    className ? `• ${className}` : ''
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/app/quiz/[id]/page.tsx",
                                lineNumber: 195,
                                columnNumber: 11
                            }, this)
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/app/quiz/[id]/page.tsx",
                        lineNumber: 193,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$app$2d$dir$2f$link$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["default"], {
                        href: "/",
                        className: "text-sm text-indigo-600 hover:underline",
                        children: "Trang chủ"
                    }, void 0, false, {
                        fileName: "[project]/src/app/quiz/[id]/page.tsx",
                        lineNumber: 199,
                        columnNumber: 9
                    }, this)
                ]
            }, void 0, true, {
                fileName: "[project]/src/app/quiz/[id]/page.tsx",
                lineNumber: 192,
                columnNumber: 7
            }, this),
            submitted && /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: "rounded-2xl border border-emerald-200 bg-emerald-50 p-5",
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        className: "text-lg font-bold text-emerald-900",
                        children: [
                            "Điểm: ",
                            submitted.score10,
                            " / 10 (",
                            submitted.correct,
                            "/",
                            submitted.total,
                            " câu đúng)"
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/app/quiz/[id]/page.tsx",
                        lineNumber: 206,
                        columnNumber: 11
                    }, this),
                    submitted.summaries.some((s)=>!s.isCorrect) && /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("button", {
                        type: "button",
                        onClick: ()=>{
                            const wrongIndices = submitted.summaries.filter((s)=>!s.isCorrect).map((s)=>s.questionIndex);
                            const filtered = wrongIndices.map((i)=>questions[i]);
                            setQuiz({
                                ...quiz,
                                questions: filtered
                            });
                            setAnswers({});
                            setSubmitted(null);
                            setStartMs(Date.now());
                        },
                        className: "mt-3 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white",
                        children: "Ôn lại các câu sai"
                    }, void 0, false, {
                        fileName: "[project]/src/app/quiz/[id]/page.tsx",
                        lineNumber: 210,
                        columnNumber: 13
                    }, this)
                ]
            }, void 0, true, {
                fileName: "[project]/src/app/quiz/[id]/page.tsx",
                lineNumber: 205,
                columnNumber: 9
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: "space-y-5",
                children: questions.map((q, idx)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        className: "rounded-2xl border border-slate-200 bg-white p-5",
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                className: "mb-3 font-semibold text-slate-900",
                                children: [
                                    "Câu ",
                                    idx + 1,
                                    ": ",
                                    q.question
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/app/quiz/[id]/page.tsx",
                                lineNumber: 233,
                                columnNumber: 13
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$quiz$2f$QuestionRenderer$2e$tsx__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["QuestionRenderer"], {
                                question: q,
                                index: idx,
                                value: answers[idx],
                                onChange: (val)=>setAnswers((prev)=>({
                                            ...prev,
                                            [idx]: val
                                        })),
                                showAnswer: Boolean(submitted)
                            }, void 0, false, {
                                fileName: "[project]/src/app/quiz/[id]/page.tsx",
                                lineNumber: 236,
                                columnNumber: 13
                            }, this),
                            submitted && q.explanation && /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                className: "mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-600",
                                children: [
                                    "Giải thích: ",
                                    q.explanation
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/app/quiz/[id]/page.tsx",
                                lineNumber: 244,
                                columnNumber: 15
                            }, this)
                        ]
                    }, idx, true, {
                        fileName: "[project]/src/app/quiz/[id]/page.tsx",
                        lineNumber: 232,
                        columnNumber: 11
                    }, this))
            }, void 0, false, {
                fileName: "[project]/src/app/quiz/[id]/page.tsx",
                lineNumber: 230,
                columnNumber: 7
            }, this),
            !submitted && /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("button", {
                type: "button",
                onClick: handleSubmit,
                className: "w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white hover:bg-indigo-500",
                children: "Nộp bài ôn tập"
            }, void 0, false, {
                fileName: "[project]/src/app/quiz/[id]/page.tsx",
                lineNumber: 253,
                columnNumber: 9
            }, this)
        ]
    }, void 0, true, {
        fileName: "[project]/src/app/quiz/[id]/page.tsx",
        lineNumber: 191,
        columnNumber: 5
    }, this);
}
}),"[project]/src/components/quiz/QuestionRenderer.tsx [app-ssr] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "QuestionRenderer",
    ()=>QuestionRenderer
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/server/route-modules/app-page/vendored/ssr/react-jsx-dev-runtime.js [app-ssr] (ecmascript)");
'use client';
;
const LABELS = [
    'A',
    'B',
    'C',
    'D'
];
function QuestionRenderer({ question, index, value, onChange, showAnswer }) {
    if (question.type === 'single') {
        const selected = typeof value === 'number' ? value : null;
        return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
            className: "space-y-2.5",
            children: (question.options ?? []).map((opt, idx)=>{
                const isPicked = selected === idx;
                const isRight = showAnswer && question.correctIndex === idx;
                return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("button", {
                    type: "button",
                    disabled: showAnswer,
                    onClick: ()=>onChange(idx),
                    className: `flex w-full items-center gap-3 rounded-xl border p-3.5 text-left text-sm transition ${isRight ? 'border-emerald-500 bg-emerald-50 font-semibold text-emerald-900' : isPicked ? 'border-indigo-600 bg-indigo-50 font-medium text-indigo-900' : 'border-slate-200 bg-white hover:border-slate-300'}`,
                    children: [
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                            className: "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-bold",
                            children: LABELS[idx]
                        }, void 0, false, {
                            fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
                            lineNumber: 37,
                            columnNumber: 15
                        }, this),
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                            children: opt
                        }, void 0, false, {
                            fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
                            lineNumber: 40,
                            columnNumber: 15
                        }, this)
                    ]
                }, idx, true, {
                    fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
                    lineNumber: 24,
                    columnNumber: 13
                }, this);
            })
        }, void 0, false, {
            fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
            lineNumber: 19,
            columnNumber: 7
        }, this);
    }
    if (question.type === 'multiple') {
        const selected = Array.isArray(value) ? value : [];
        const toggle = (idx)=>{
            const next = selected.includes(idx) ? selected.filter((i)=>i !== idx) : [
                ...selected,
                idx
            ];
            onChange(next.sort());
        };
        return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
            className: "space-y-2.5",
            children: (question.options ?? []).map((opt, idx)=>{
                const isPicked = selected.includes(idx);
                const isRight = showAnswer && (question.correctIndices ?? []).includes(idx);
                return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("button", {
                    type: "button",
                    disabled: showAnswer,
                    onClick: ()=>toggle(idx),
                    className: `flex w-full items-center gap-3 rounded-xl border p-3.5 text-left text-sm ${isRight ? 'border-emerald-500 bg-emerald-50 text-emerald-900' : isPicked ? 'border-indigo-600 bg-indigo-50 text-indigo-900' : 'border-slate-200 bg-white'}`,
                    children: [
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("input", {
                            type: "checkbox",
                            readOnly: true,
                            checked: isPicked,
                            className: "h-4 w-4"
                        }, void 0, false, {
                            fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
                            lineNumber: 73,
                            columnNumber: 15
                        }, this),
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                            className: "font-bold",
                            children: [
                                LABELS[idx],
                                "."
                            ]
                        }, void 0, true, {
                            fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
                            lineNumber: 74,
                            columnNumber: 15
                        }, this),
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                            children: opt
                        }, void 0, false, {
                            fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
                            lineNumber: 75,
                            columnNumber: 15
                        }, this)
                    ]
                }, idx, true, {
                    fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
                    lineNumber: 60,
                    columnNumber: 13
                }, this);
            })
        }, void 0, false, {
            fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
            lineNumber: 55,
            columnNumber: 7
        }, this);
    }
    if (question.type === 'true_false') {
        const selected = typeof value === 'boolean' ? value : null;
        return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
            className: "grid grid-cols-2 gap-3",
            children: [
                {
                    label: 'Đúng',
                    val: true
                },
                {
                    label: 'Sai',
                    val: false
                }
            ].map((item)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("button", {
                    type: "button",
                    disabled: showAnswer,
                    onClick: ()=>onChange(item.val),
                    className: `rounded-xl border p-4 text-center font-semibold ${showAnswer && question.correctBool === item.val ? 'border-emerald-500 bg-emerald-50 text-emerald-900' : selected === item.val ? 'border-indigo-600 bg-indigo-50 text-indigo-900' : 'border-slate-200 bg-white'}`,
                    children: item.label
                }, String(item.val), false, {
                    fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
                    lineNumber: 91,
                    columnNumber: 11
                }, this))
        }, void 0, false, {
            fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
            lineNumber: 86,
            columnNumber: 7
        }, this);
    }
    if (question.type === 'matching') {
        const pairs = question.pairs ?? [];
        const mapVal = value && typeof value === 'object' ? value : {};
        const rightOptions = pairs.map((p)=>p.right);
        return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
            className: "space-y-3",
            children: pairs.map((pair, idx)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                    className: "grid items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-2",
                    children: [
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                            className: "text-sm font-medium text-slate-800",
                            children: [
                                index + 1,
                                ".",
                                idx + 1,
                                " ",
                                pair.left
                            ]
                        }, void 0, true, {
                            fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
                            lineNumber: 119,
                            columnNumber: 13
                        }, this),
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("select", {
                            disabled: showAnswer,
                            value: mapVal[idx] ?? '',
                            onChange: (e)=>onChange({
                                    ...mapVal,
                                    [idx]: e.target.value
                                }),
                            className: "rounded-lg border border-slate-300 px-3 py-2 text-sm",
                            children: [
                                /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("option", {
                                    value: "",
                                    children: "-- Chọn đáp án ghép --"
                                }, void 0, false, {
                                    fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
                                    lineNumber: 128,
                                    columnNumber: 15
                                }, this),
                                rightOptions.map((r, rIdx)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("option", {
                                        value: r,
                                        children: r
                                    }, rIdx, false, {
                                        fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
                                        lineNumber: 130,
                                        columnNumber: 17
                                    }, this))
                            ]
                        }, void 0, true, {
                            fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
                            lineNumber: 122,
                            columnNumber: 13
                        }, this)
                    ]
                }, idx, true, {
                    fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
                    lineNumber: 118,
                    columnNumber: 11
                }, this))
        }, void 0, false, {
            fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
            lineNumber: 116,
            columnNumber: 7
        }, this);
    }
    if (question.type === 'drag_fill') {
        const blanks = question.blanks ?? [];
        const answers = Array.isArray(value) ? value : Array(blanks.length).fill('');
        const pool = [
            ...new Set([
                ...blanks,
                ...question.distractors ?? []
            ])
        ];
        return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
            className: "space-y-4",
            children: [
                /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                    className: "flex flex-wrap gap-2",
                    children: blanks.map((_, bIdx)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("input", {
                            type: "text",
                            disabled: showAnswer,
                            value: answers[bIdx] ?? '',
                            onChange: (e)=>{
                                const next = [
                                    ...answers
                                ];
                                next[bIdx] = e.target.value;
                                onChange(next);
                            },
                            placeholder: `Chỗ trống ${bIdx + 1}`,
                            className: "min-w-[160px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        }, bIdx, false, {
                            fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
                            lineNumber: 149,
                            columnNumber: 13
                        }, this))
                }, void 0, false, {
                    fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
                    lineNumber: 147,
                    columnNumber: 9
                }, this),
                !showAnswer && pool.length > 0 && /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                    className: "flex flex-wrap gap-2",
                    children: pool.map((word)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("button", {
                            type: "button",
                            onClick: ()=>{
                                const emptyIdx = answers.findIndex((a)=>!a.trim());
                                const target = emptyIdx === -1 ? 0 : emptyIdx;
                                const next = [
                                    ...answers
                                ];
                                next[target] = word;
                                onChange(next);
                            },
                            className: "rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100",
                            children: [
                                "+ ",
                                word
                            ]
                        }, word, true, {
                            fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
                            lineNumber: 167,
                            columnNumber: 15
                        }, this))
                }, void 0, false, {
                    fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
                    lineNumber: 165,
                    columnNumber: 11
                }, this)
            ]
        }, void 0, true, {
            fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
            lineNumber: 146,
            columnNumber: 7
        }, this);
    }
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("input", {
        type: "text",
        disabled: showAnswer,
        value: typeof value === 'string' ? value : '',
        onChange: (e)=>onChange(e.target.value),
        placeholder: question.hint ?? 'Nhập câu trả lời...',
        className: "w-full rounded-xl border border-slate-300 px-4 py-3 text-sm"
    }, void 0, false, {
        fileName: "[project]/src/components/quiz/QuestionRenderer.tsx",
        lineNumber: 189,
        columnNumber: 5
    }, this);
}
}),"[project]/src/lib/quiz-types.ts [app-ssr] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "normalizeQuestion",
    ()=>normalizeQuestion
]);
const VALID_TYPES = [
    "single",
    "multiple",
    "true_false",
    "matching",
    "drag_fill",
    "essay"
];
function normalizeQuestion(raw) {
    const q = raw && typeof raw === "object" ? raw : {};
    const type = VALID_TYPES.includes(q.type) ? q.type : "single";
    const question = String(q.question ?? "");
    if (type === "multiple") {
        const options = Array.isArray(q.options) ? q.options.slice(0, 4) : [
            "",
            "",
            "",
            ""
        ];
        while(options.length < 4)options.push("");
        const correctIndices = Array.isArray(q.correctIndices) ? [
            ...new Set(q.correctIndices.map(Number).filter((n)=>n >= 0 && n <= 3))
        ].sort() : [
            0
        ];
        return {
            type,
            question,
            explanation: q.explanation ?? "",
            options,
            correctIndices: correctIndices.length ? correctIndices : [
                0
            ]
        };
    }
    if (type === "true_false") {
        return {
            type,
            question,
            explanation: q.explanation ?? "",
            correctBool: typeof q.correctBool === "boolean" ? q.correctBool : true
        };
    }
    if (type === "matching") {
        const pairs = Array.isArray(q.pairs) ? q.pairs.map((p)=>({
                left: String(p?.left ?? ""),
                right: String(p?.right ?? "")
            })) : [];
        while(pairs.length < 2)pairs.push({
            left: "",
            right: ""
        });
        return {
            type,
            question,
            explanation: q.explanation ?? "",
            pairs
        };
    }
    if (type === "drag_fill") {
        const count = Math.max(1, (question.match(/___+/g) ?? []).length);
        const blanks = Array.isArray(q.blanks) ? q.blanks.map(String) : [];
        while(blanks.length < count)blanks.push("");
        return {
            type,
            question,
            explanation: q.explanation ?? "",
            blanks: blanks.slice(0, count),
            distractors: Array.isArray(q.distractors) ? q.distractors.map(String).filter(Boolean) : []
        };
    }
    if (type === "essay") {
        const acceptedAnswers = Array.isArray(q.acceptedAnswers) ? q.acceptedAnswers.map(String).filter(Boolean) : [
            ""
        ];
        return {
            type,
            question,
            explanation: q.explanation ?? "",
            acceptedAnswers: acceptedAnswers.length ? acceptedAnswers : [
                ""
            ],
            suggestionsPool: Array.isArray(q.suggestionsPool) ? q.suggestionsPool.map(String).filter(Boolean) : [
                ...acceptedAnswers
            ],
            hint: String(q.hint ?? "Nhập câu trả lời...")
        };
    }
    const options = Array.isArray(q.options) ? q.options.slice(0, 4) : [
        "",
        "",
        "",
        ""
    ];
    while(options.length < 4)options.push("");
    return {
        type: "single",
        question,
        explanation: q.explanation ?? "",
        options,
        correctIndex: typeof q.correctIndex === "number" ? q.correctIndex : 0
    };
}
}),"[project]/src/lib/score-utils.ts [app-ssr] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "aggregateAttemptsByStudent",
    ()=>aggregateAttemptsByStudent,
    "buildScoreDistribution",
    ()=>buildScoreDistribution,
    "calcScore10",
    ()=>calcScore10
]);
function calcScore10(correct, total) {
    if (!total || total <= 0) return 0;
    return Number((correct / total * 10).toFixed(2));
}
function aggregateAttemptsByStudent(attempts, mode) {
    const completed = attempts.filter((a)=>a.status === "completed");
    if (mode === "all") return completed;
    const map = new Map();
    for (const item of completed){
        const key = `${item.class_name.trim().toLowerCase()}__${item.student_name.trim().toLowerCase()}`;
        const prev = map.get(key);
        if (!prev) {
            map.set(key, item);
            continue;
        }
        if (mode === "best") {
            const better = Number(item.score_10) > Number(prev.score_10) || Number(item.score_10) === Number(prev.score_10) && item.duration_seconds < prev.duration_seconds;
            if (better) map.set(key, item);
        } else {
            const prevTime = new Date(prev.submitted_at ?? prev.started_at).getTime();
            const itemTime = new Date(item.submitted_at ?? item.started_at).getTime();
            if (itemTime >= prevTime) map.set(key, item);
        }
    }
    return Array.from(map.values()).sort((a, b)=>Number(b.score_10) - Number(a.score_10));
}
function buildScoreDistribution(attempts) {
    const ranges = [
        {
            label: "< 5.0",
            min: 0,
            max: 4.99
        },
        {
            label: "5.0 - 6.4",
            min: 5,
            max: 6.49
        },
        {
            label: "6.5 - 7.9",
            min: 6.5,
            max: 7.99
        },
        {
            label: "8.0 - 8.9",
            min: 8,
            max: 8.99
        },
        {
            label: "9.0 - 10",
            min: 9,
            max: 10
        }
    ];
    const total = attempts.length || 1;
    return ranges.map((r)=>{
        const count = attempts.filter((a)=>{
            const s = Number(a.score_10);
            return s >= r.min && s <= r.max;
        }).length;
        return {
            ...r,
            count,
            percent: attempts.length ? Math.round(count / total * 100) : 0
        };
    });
}
}),"[project]/src/lib/supabase.ts [app-ssr] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "supabase",
    ()=>supabase
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$supabase$2f$supabase$2d$js$2f$dist$2f$index$2e$mjs__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/@supabase/supabase-js/dist/index.mjs [app-ssr] (ecmascript) <locals>");
;
const supabaseUrl = ("TURBOPACK compile-time value", "https://bvcmvidtbmkdpvkprjnj.supabase.co") ?? "";
const supabaseAnonKey = ("TURBOPACK compile-time value", "sb_publishable_7eh_ra34_0CFfC6rO4Bkpw_lDSK5X8a") ?? "";
const supabase = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$supabase$2f$supabase$2d$js$2f$dist$2f$index$2e$mjs__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__$3c$locals$3e$__["createClient"])(supabaseUrl, supabaseAnonKey);
})];})()

//# sourceMappingURL=src_12hnrqd6aa49y._.js.map