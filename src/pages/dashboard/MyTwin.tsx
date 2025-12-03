import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import React, { useState, useEffect, useRef } from "react";
import { apiFetch } from "@/lib/api";
import { sendMonitoringLog } from "@/lib/monitor";
import { toast } from "@/hooks/use-toast";
import {
  User,
  MessageCircle,
  Send,
  Sparkles,
  Camera,
  FileText,
  Mic,
} from "lucide-react";
import InlineToast from "@/components/ui/InlineToast";
import {
  setLastAnsweredQuestion,
  getLastAnsweredQuestion,
} from "@/lib/lastAnsweredQuestion";

const MyTwin = () => {
  const { user } = useAuth();
  const [inputText, setInputText] = useState("");
  const [lastFollowUp, setLastFollowUp] = useState<any | null>(null);
  const prevFollowUpRef = useRef<any | null>(null);
  const skipSeedNextRef = useRef<boolean>(false);
  const initialFetchRef = useRef<boolean>(true);

  const [twinPersonalityState, setTwinPersonalityState] = useState({
    mood: "",
    learningFocus: "",
    lastActive: "",
    conversationTopics: [],
    twinInsights: [],
    extractedSkills: [],
    extractedExperience: [],
  });

  // Function to extract skills from personality text
  const extractSkillsFromPersonality = (text: string): string[] => {
    if (!text) return [];

    const skillKeywords: Record<string, string[]> = {
      "Emotional Intelligence": ["empathetic", "empathy", "understanding", "emotionally aware", "emotional"],
      "Critical Thinking": ["analytical", "logical", "logic", "critical thinking", "problem-solving", "analytical"],
      "Communication": ["communication", "articulate", "expressive", "conversational", "dialogue"],
      "Active Listening": ["listening", "attentive", "hear", "comprehend"],
      "Interpersonal Skills": ["interpersonal", "relationship", "social", "collaborative", "teamwork"],
      "Conflict Resolution": ["conflict resolution", "compromise", "negotiation", "mediation"],
      "Self-awareness": ["introspective", "reflective", "self-aware", "self-reflection", "thoughtful"],
      "Growth Mindset": ["growth", "development", "learning", "improvement", "personal development"],
      "Strategic Thinking": ["strategic", "planning", "vision", "long-term"],
      "Leadership": ["leadership", "influence", "guide", "lead", "mentor"],
      "Adaptability": ["adaptable", "flexible", "adjust", "adapt", "resilient"],
      "Creativity": ["creative", "creative thinking", "innovative", "imagination"],
      "Decision Making": ["decision", "decisive", "judgment", "evaluate"],
      "Collaboration": ["collaborate", "cooperate", "work together", "partner"],
    };

    const lowerText = text.toLowerCase();
    const foundSkills = new Set<string>();

    Object.entries(skillKeywords).forEach(([skill, keywords]) => {
      keywords.forEach((keyword) => {
        if (lowerText.includes(keyword)) {
          foundSkills.add(skill);
        }
      });
    });

    return Array.from(foundSkills);
  };

  // Function to extract experience from personality text
  const extractExperienceFromPersonality = (text: string): string[] => {
    if (!text) return [];

    const experienceKeywords: Record<string, string[]> = {
      "Team Leadership": ["led", "lead", "leading", "managed", "manage", "managing", "directed", "direction", "supervised"],
      "Project Management": ["project", "projects", "implemented", "executed", "deliverables", "timeline"],
      "Team Collaboration": ["worked with", "collaborated", "worked together", "team", "teams", "group work", "partnership"],
      "Stakeholder Management": ["stakeholder", "client", "customers", "communication with", "negotiated", "presented"],
      "Strategy Development": ["strategy", "strategic", "planning", "vision", "roadmap", "goals"],
      "Problem Solving": ["solved", "resolved", "troubleshoot", "challenge", "challenges", "overcome"],
      "Training & Mentoring": ["mentored", "trained", "coaching", "coaching others", "developed people", "mentoring"],
      "Cross-functional Work": ["cross-functional", "cross-team", "multiple departments", "worked across"],
      "Process Improvement": ["improved", "streamlined", "optimized", "efficiency", "effectiveness"],
      "Innovative Initiatives": ["innovation", "innovative", "new approach", "pioneering", "first to"],
      "Quality Assurance": ["quality", "standards", "excellence", "best practices", "consistency"],
      "Customer Focus": ["customer", "user-centered", "customer satisfaction", "client needs", "customer experience"],
    };

    const lowerText = text.toLowerCase();
    const foundExperience = new Set<string>();

    Object.entries(experienceKeywords).forEach(([experience, keywords]) => {
      keywords.forEach((keyword) => {
        if (lowerText.includes(keyword)) {
          foundExperience.add(experience);
        }
      });
    });

    return Array.from(foundExperience);
  };

  const sharingOptions = [
    { icon: Camera, label: "Photo", color: "text-electric-teal" },
    { icon: FileText, label: "Document", color: "text-neural-blue" },
    { icon: Mic, label: "Voice Note", color: "text-cyber-blue" },
  ];

  const [sharingLoading, setSharingLoading] = useState(false);
  const [inlineToastVisible, setInlineToastVisible] = useState(false);
  const [inlineToastMessage, setInlineToastMessage] = useState<string>(
    "good effort! Can you add a little more detail?",
  );
  const inlineToastTimerRef = useRef<number | null>(null);
  const showInlineToast = (msg: string) => {
    try {
      // clear any existing toast timer
      if (inlineToastTimerRef.current) {
        clearTimeout(inlineToastTimerRef.current);
        inlineToastTimerRef.current = null;
      }
      setInlineToastMessage(msg);
      setInlineToastVisible(true);
      // hide after 10 seconds
      inlineToastTimerRef.current = window.setTimeout(() => {
        try {
          setInlineToastVisible(false);
        } catch (e) {}
        inlineToastTimerRef.current = null;
      }, 10000);
    } catch (e) {
      console.debug("showInlineToast failed", e);
    }
  };
  const [shareMilestoneId, setShareMilestoneId] = useState<string | null>(null);
  const [whoLoading, setWhoLoading] = useState(false);
  const [lastDebug, setLastDebug] = useState<any | null>(null);
  const problematicQuestions = [
    "how can your writing sound unmistakably yours?",
    "why does your story belong in this genre?",
  ];
  const isProblematicFollowUp = (item: any) => {
    if (!item) return false;
    try {
      const text = String(
        item?.aiTask ?? item?.task ?? item?.prompt ?? item?.question ?? "",
      )
        .trim()
        .toLowerCase();
      if (!text) return false;
      return problematicQuestions.includes(text);
    } catch (e) {
      return false;
    }
  };

  const resolveShareMilestoneId = async () => {
    const tryPaths = [
      "api/biography-milestones/milestones",
      "biography-milestones/milestones",
      "api/biography-milestones",
      "biography-milestones",
    ];

    for (const p of tryPaths) {
      try {
        const res = await apiFetch(p);
        if (!res || !res.ok) continue;
        let json: any = null;
        try {
          json = await res.json().catch(() => null);
        } catch {
          json = null;
        }
        if (!json) continue;

        let arr: any[] = [];
        if (Array.isArray(json)) arr = json;
        else if (Array.isArray(json?.items)) arr = json.items;
        else if (Array.isArray(json?.data)) arr = json.data;
        else if (Array.isArray(json?.taskAnswers)) arr = json.taskAnswers;

        if (!arr || arr.length === 0) continue;

        for (const item of arr) {
          const title = String(
            item?.title ?? item?.task ?? item?.name ?? "",
          ).toLowerCase();
          if (!title) continue;
          if (
            title.includes("share with your twin") ||
            title.includes("share with twin") ||
            title.includes("share with your")
          ) {
            const id =
              item?.milestoneId ??
              item?.id ??
              item?.biographyMilestoneId ??
              item?.taskAnswerId ??
              null;
            if (id != null) {
              setShareMilestoneId(String(id));
              return String(id);
            }
          }
        }
      } catch (err) {
        continue;
      }
    }
    return null;
  };

  // Fetch existing personality summaries on mount and populate UI
  useEffect(() => {
    (async () => {
      try {
        if (!user || !user.id) return;
        const path =
          "api/user-inferences/" + encodeURIComponent(user.id) + "/summaries";
        const res = await apiFetch(path);
        if (!res || !res.ok) return;
        let text = "";
        try {
          text = await res.text();
        } catch (e) {
          text = "";
        }
        let data: any = null;
        try {
          data = text ? JSON.parse(text) : null;
        } catch {
          data = text;
        }

        const arr = Array.isArray(data)
          ? data
          : Array.isArray(data?.items)
            ? data.items
            : Array.isArray(data?.data)
              ? data.data
              : [];
        if (!arr || arr.length === 0) return;

        // Pick the most recent summary if createdDate exists, otherwise first
        const sorted = arr.slice().sort((a: any, b: any) => {
          const da = new Date(a?.createdDate || a?.createdAt || 0).getTime();
          const db = new Date(b?.createdDate || b?.createdAt || 0).getTime();
          return db - da;
        });
        const item = sorted[0];
        const summaryStr = item?.summary ?? item?.Summary ?? item?.text ?? null;
        const personalityStr =
          item?.personality ?? item?.Personality ?? item?.tags ?? null;

        if (summaryStr || personalityStr) {
          const insights = summaryStr
            ? String(summaryStr)
                .split(/\.\s+/)
                .map((s: string) => s.trim())
                .filter(Boolean)
            : undefined;
          const topics = personalityStr
            ? String(personalityStr)
                .split(/,\s*/)
                .map((s: string) => s.trim())
                .filter(Boolean)
            : undefined;

          // Extract skills and experience from the summary text
          const extractedSkills = summaryStr ? extractSkillsFromPersonality(String(summaryStr)) : [];
          const extractedExperience = summaryStr ? extractExperienceFromPersonality(String(summaryStr)) : [];

          setTwinPersonalityState((prev: any) => ({
            ...prev,
            ...(insights ? { twinInsights: insights } : {}),
            ...(topics ? { conversationTopics: topics } : {}),
            ...(extractedSkills.length > 0 ? { extractedSkills } : {}),
            ...(extractedExperience.length > 0 ? { extractedExperience } : {}),
            mood: personalityStr
              ? String(personalityStr).split(",")[0]?.trim() || prev.mood
              : prev.mood,
          }));

          setLastDebug((prev: any) => ({
            ...(prev || {}),
            initialFetch: { status: res.status, item },
          }));
          try {
            sendMonitoringLog("user-inference-initial-fetch", {
              userId: user?.id || null,
              summariesCount: arr.length,
              used: item,
            });
          } catch (e) {}
        }
      } catch (err) {
        console.debug("initial summaries fetch failed", err);
      }
    })();
  }, [user?.id]);

  // Who you are action and debug
  const handleWhoYouAre = async () => {
    if (!user || !user.id) {
      return;
    }

    setWhoLoading(true);
    const whoStartedAt = Date.now();
    const endpoint = `api/user-inferences/api/user-inferences/summaries`;

    try {
      setLastDebug({ step: "starting", endpoint });

      const getRes = await apiFetch(endpoint);
      let getText = "";
      try {
        getText = await getRes.text();
      } catch (e) {
        getText = "";
      }
      let getData: any = null;
      try {
        getData = getText ? JSON.parse(getText) : null;
      } catch {
        getData = getText;
      }

      setLastDebug((prev: any) => ({
        ...(prev || {}),
        response: { status: getRes.status, ok: getRes.ok, body: getData || getText },
      }));

      if (!getRes.ok) {
        setLastDebug((prev: any) => ({ ...(prev || {}), error: "Failed to fetch summaries" }));
        setWhoLoading(false);
        return;
      }

      // GET succeeded - extract personality and summary
      try {
        const item = getData;
        if (item) {
          const personalityStr = item?.personality ?? null;
          const summaryStr = item?.summary ?? null;

          if (personalityStr || summaryStr) {
            // Extract skills and experience from the summary text
            const extractedSkills = summaryStr ? extractSkillsFromPersonality(String(summaryStr)) : [];
            const extractedExperience = summaryStr ? extractExperienceFromPersonality(String(summaryStr)) : [];

            setTwinPersonalityState((prev) => ({
              ...prev,
              twinInsights: summaryStr ? [summaryStr] : [],
              conversationTopics: personalityStr ? [personalityStr] : [],
              extractedSkills: extractedSkills.length > 0 ? extractedSkills : [],
              extractedExperience: extractedExperience.length > 0 ? extractedExperience : [],
              mood: prev.mood,
            }));
          }
        }
      } catch (e) {
        console.debug("apply get summaries to UI failed", e);
      }

    } catch (err) {
      console.error("whoYouAre error", err);
      setLastDebug((prev: any) => ({ ...(prev || {}), error: String(err), errorObj: err }));
    } finally {
      try {
        const minLoadingMs = 600;
        const elapsed =
          typeof whoStartedAt === "number" ? Date.now() - whoStartedAt : 0;
        const remaining = minLoadingMs - elapsed;
        if (remaining > 0) {
          await new Promise((res) => setTimeout(res, remaining));
        }
      } catch (e) {
        /* ignore timing errors */
      }
      setLastDebug((prev: any) => ({ ...(prev || {}), completed: true }));
      setWhoLoading(false);
    }
  };


  const handleSendMessage = () => {
    if (!inputText.trim()) return;

    const userResponseOptimistic = inputText;

    // capture the currently displayed AI follow-up so we can restore it on failure
    const answeredFollowUp = latestFollowUp;
    // remove the displayed AI question immediately (it should only disappear after I click Share)
    try {
      if (answeredFollowUp) setLatestFollowUp(null);
    } catch (e) {
      console.debug("clear latestFollowUp failed", e);
    }

    // do not record the AI question until submission succeeds; clear input optimistically
    try {
      setInputText("");
    } catch (e) {
      console.debug("clear input failed", e);
    }

    (async () => {
      setSharingLoading(true);

      // ensure we have a valid shareMilestoneId; do NOT fallback to latestFollowUp or hardcoded ids
      let biographyMilestoneId: string | null = shareMilestoneId ?? null;
      if (!biographyMilestoneId) {
        try {
          biographyMilestoneId = await resolveShareMilestoneId();
        } catch (e) {
          biographyMilestoneId = null;
        }
      }
      if (!biographyMilestoneId) {
        try {
          setInputText(userResponseOptimistic);
        } catch (e) {}
        try {
          setLatestFollowUp(answeredFollowUp);
        } catch (e) {}
        try {
          toast({
            title:
              'Unable to find the "Share with Your Twin" milestone. Please contact support.',
          });
        } catch (e) {}
        setSharingLoading(false);
        return;
      }

      const payload: Record<string, any> = {
        biographyMilestoneId:
          (Number.isFinite(Number(biographyMilestoneId)) && Number(biographyMilestoneId) !== 0)
            ? Number(biographyMilestoneId)
            : null,
        conversationId: "3fa85f64-5717-4562-b3fc-2c963f66afa6",
        parentTaskAnswerId: null,
        aiTask: null,
        answer: userResponseOptimistic.trim() || null,
        inference: null,
      };

      let pathUsed = "api/biography-milestones/generate-follow-up-task";
      try {
        console.debug("Share attempt", pathUsed, payload);

        let res = await apiFetch(pathUsed, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(payload),
        });

        let text = "";
        try {
          text = await res.text();
        } catch (e) {
          text = "";
        }
        let data: any = null;
        try {
          data = text ? JSON.parse(text) : null;
        } catch {
          data = text;
        }

        // If 400 validation mentioning createTaskAnswerDto, retry wrapped
        const needWrapper =
          !res.ok &&
          res.status === 400 &&
          text &&
          text.toString().toLowerCase().includes("createtaskanswerdto");
        if (needWrapper) {
          pathUsed =
            "api/biography-milestones/task-answers (wrapped)";
          try {
            res = await apiFetch(
              "api/biography-milestones/task-answers",
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Accept: "application/json",
                },
                body: JSON.stringify({ createTaskAnswerDto: payload }),
              },
            );
            text = "";
            try {
              text = await res.text();
            } catch (e) {
              text = "";
            }
            try {
              data = text ? JSON.parse(text) : null;
            } catch {
              data = text;
            }
          } catch (err) {
            console.debug("Wrapped retry network error", err);
          }
        }

        // response received

        if (!res.ok) {
          const msg =
            (data && (data.message || data.error)) ||
            text ||
            `HTTP ${res?.status}`;
          console.warn("Share failed", pathUsed, msg);
          // share failed
          try {
            setInputText(userResponseOptimistic);
          } catch (e) {}
          try {
            setLatestFollowUp(answeredFollowUp);
          } catch (e) {}
          return;
        }

        // parse and normalize like TwinCourses
        let answerObj: any = null;
        let aiQuestion: string | undefined;
        const candidates = [data, data?.data, data?.result, data?.value].filter(
          Boolean,
        );
        for (const c of candidates) {
          if (!c) continue;
          if (c.answer) {
            answerObj = c.answer;
            break;
          }
          if (c.Answer) {
            answerObj = c.Answer;
            break;
          }
          if (
            c.taskAnswerId ||
            c.TaskAnswerId ||
            c.biographyMilestoneId ||
            c.BiographyMilestoneId
          ) {
            answerObj = c;
            break;
          }
          if (c.value && (c.value.answer || c.value.Answer)) {
            answerObj = c.value.answer || c.value.Answer;
            break;
          }
        }
        if (!answerObj && data?.Answer) answerObj = data.Answer;
        if (!answerObj && data?.answer) answerObj = data.answer;
        aiQuestion =
          data?.aiQuestion ??
          data?.AIQuestion ??
          data?.AIquestion ??
          answerObj?.aiTask ??
          answerObj?.AITask ??
          undefined;

        const created = answerObj ?? data ?? null;
        const normalized = created
          ? {
              id:
                created?.id ??
                created?.taskAnswerId ??
                created?.TaskAnswerId ??
                null,
              biographyMilestoneId:
                created?.biographyMilestoneId ??
                created?.BiographyMilestoneId ??
                null,
              aiTask: (() => {
                const candidate = aiQuestion ?? created?.aiTask ?? created?.AITask ?? null;
                if (!candidate) return null;
                const s = String(candidate).trim();
                const isInternal = /(^|\W)follow[_-]up[_-]task[\w\.\-:]*($|\W)/i.test(s) || (/^[\w\.\-:]+$/.test(s) && !/\s/.test(s) && /[\.:]/.test(s));
                if (isInternal) return null;
                return s;
              })(),
              answer: created?.answer ?? created?.Answer ?? null,
              inference: created?.inference ?? null,
              conversationId: created?.conversationId ?? null,
              parentTaskAnswerId: created?.parentTaskAnswerId ?? null,
              raw: created,
            }
          : null;

        const aiText = normalized?.aiTask
          ? String(normalized.aiTask).trim()
          : "";
        const ansText = normalized?.answer
          ? String(normalized.answer).trim()
          : "";
        const lowerAi = aiText.toLowerCase();

        // If AI explicitly indicates there is no follow-up task, show it in the UI
        try {
          const serverMsg =
            String(data?.message ?? data?.error ?? "").trim() || "";
          const serverMsgLower = serverMsg.toLowerCase();
          if (
            (aiText &&
              (lowerAi.includes("no follow") ||
                lowerAi.includes("no follow-up") ||
                lowerAi.includes("no next task") ||
                lowerAi.includes("no follow up task"))) ||
            (serverMsgLower &&
              (serverMsgLower.includes("no follow") ||
                serverMsgLower.includes("no follow-up") ||
                serverMsgLower.includes("no next task") ||
                serverMsgLower.includes("no follow up task")))
          ) {
            const display = serverMsg || aiText || "No follow up task";
            try {
              setLatestFollowUp({
                id: null,
                biographyMilestoneId: normalized?.biographyMilestoneId ?? null,
                aiTask: display,
                createdAt: new Date().toISOString(),
                raw: data,
              });
            } catch (e) {}
            try {
              setInlineToastVisible(false);
            } catch (e) {}
            return;
          }
        } catch (e) {
          /* ignore detection errors */
        }

        const isUnclear =
          !normalized ||
          !aiText;

        if (isUnclear) {
          // Server returned an unclear response. Show a single inline toast (2s), then fetch the latest AI task from the DB
          try {
            showInlineToast("good effort! Can you add a little more detail?");
          } catch (e) {
            console.debug("showInlineToast error", e);
          }

          // wait for the inline toast to disappear (mirrors Milestones flow)
          try {
            await new Promise((res) => setTimeout(res, 4000));
          } catch (e) {}

          // Milestones-style fallback: prefer the follow-up that was visible before submit (answeredFollowUp), then lastFollowUp, then prevFollowUpRef, then DB fetch
          try {
            if (answeredFollowUp && !isProblematicFollowUp(answeredFollowUp)) {
              try {
                setLatestFollowUp(answeredFollowUp);
              } catch (e) {}
            } else if (lastFollowUp && !isProblematicFollowUp(lastFollowUp)) {
              try {
                setLatestFollowUp(lastFollowUp);
              } catch (e) {}
            } else if (prevFollowUpRef.current) {
              try {
                setLatestFollowUp(prevFollowUpRef.current);
              } catch (e) {}
            }
          } catch (e) {
            console.debug("apply milestones-style fallback failed", e);
          }

          // Ensure textarea is cleared after handling
          try {
            setInputText("");
          } catch (e) {
            console.debug("clear input failed", e);
          }

          return;
        }

        // After submitting, optimistic update: clear input and display only the follow-up question (do NOT include any 'answer' text)
        try {
          setInputText("");
        } catch (e) {}
        try {
          const newFollowUp: any = {
            id: normalized?.id ?? normalized?.taskAnswerId ?? null,
            biographyMilestoneId: normalized?.biographyMilestoneId ?? null,
            aiTask: aiText || normalized?.aiTask || null,
            createdAt:
              normalized?.createdAt ??
              normalized?.created ??
              new Date().toISOString(),
            raw: normalized?.raw ?? normalized,
          };
          setLatestFollowUp((prev: any) => {
            try {
              if (!isProblematicFollowUp(prev)) prevFollowUpRef.current = prev;
              else prevFollowUpRef.current = null;
            } catch (e) {}
            return newFollowUp;
          });
          try {
            setInlineToastVisible(false);
          } catch (e) {}
          // Record that the user answered the previous follow-up question
          try {
            setLastAnsweredQuestion(
              prevFollowUpRef.current?.aiTask ??
                prevFollowUpRef.current?.task ??
                null,
            );
          } catch (e) {}
        } catch (e) {
          console.debug("opt update failed", e);
        }
      } catch (err: any) {
        console.error("Share network error", err);
        // network error
        try {
          setInputText(userResponseOptimistic);
        } catch (e) {}
        try {
          setLatestFollowUp(answeredFollowUp);
        } catch (e) {}
      } finally {
        setSharingLoading(false);
      }
    })();
  };

  // Fetch latest unanswered follow-up task for milestone/course ID 45
  const [latestFollowUp, setLatestFollowUp] = useState<any | null>(null);

  const fetchLatestFollowUp = async () => {
    // Disabled: do not attempt GET-based retrieval of latest follow-up tasks.
    // The application should rely on POST responses (generate-follow-up-task) only.
    return null;
  };

  useEffect(() => {
    (async () => {
      try {
        await resolveShareMilestoneId();
      } catch (e) {}
      // ensure textarea is cleared on initial load and remove any cached browser value
      try {
        setInputText("");
      } catch (e) {
        console.debug("initial clear failed", e);
      }
      try {
        const ta = document.querySelector(
          'textarea[name="share_with_twin"]',
        ) as HTMLTextAreaElement | null;
        if (ta) {
          try {
            ta.value = "";
          } catch (e) {}
        }
      } catch (e) {}
    })();
  }, []);


  return (
    <div className="space-y-3 sm:space-y-4 max-w-full mobile-scroll-safe">
      {/* Twin Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-10 h-10 sm:w-12 sm:h-12 border-2 border-logo-teal/20 bg-gradient-to-br from-logo-teal to-logo-blue text-white text-sm font-bold rounded-full flex items-center justify-center overflow-hidden">
              <img
                src="https://cdn.builder.io/api/v1/image/assets%2F9eb589ffbc6c49358297f18e37def568%2F6a0025d051a042e3acca361bb0672c90?format=webp&width=800"
                alt="Living CV avatar"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 sm:w-4 sm:h-4 bg-green-500 rounded-full border-1 border-background flex items-center justify-center">
              <div className="w-1 h-1 sm:w-1.5 sm:h-1.5 bg-white rounded-full animate-pulse"></div>
            </div>
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">
              {user?.name ? `${user.name}'s Living CV` : "Living CV"}
            </h1>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Badge className="bg-green-100 text-green-800 text-xs sm:text-sm px-1.5 py-0.5">
                {twinPersonalityState.lastActive}
              </Badge>
              <span className="text-xs sm:text-sm text-gray-600 dark:text-gray-300">
                Mood: {twinPersonalityState.mood}
              </span>
            </div>
          </div>

          {/* Move who-you-are button closer to avatar */}
          <Button
            variant="outline"
            size="sm"
            className="text-xs px-3 py-1.5 sm:ml-4 bg-gradient-to-r from-electric-teal to-neural-blue text-white border-0 hover:from-electric-teal/80 hover:to-neural-blue/80"
            onClick={handleWhoYouAre}
            disabled={whoLoading}
          >
            {whoLoading ? "Processing..." : "who you are"}
          </Button>
        </div>
      </div>


      {/* What I Know About You & Topics Sections */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
        <Card className="border-electric-teal/20">
          <CardContent className="p-3">
            <div className="mb-3">
              <div className="flex items-center gap-2 mb-2">
                <User className="h-3 w-3 sm:h-4 sm:w-4 animate-pulse text-logo-teal" />
                <h3 className="bg-gradient-to-r from-logo-teal via-electric-teal to-logo-blue bg-clip-text text-transparent animate-pulse font-bold text-xs sm:text-sm">
                  ✨ Your personality ✨
                </h3>
              </div>
            </div>
            <div className="space-y-2">
              {twinPersonalityState.twinInsights.map((insight, index) => (
                <div
                  key={index}
                  className="p-2 rounded bg-gradient-to-r from-logo-teal/5 to-logo-blue/5 border-l-2 border-logo-teal"
                >
                  <p className="text-[10px] sm:text-xs font-medium text-gray-800 dark:text-gray-100 leading-relaxed" style={{lineHeight: '1.8'}}>
                    {insight}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="border-electric-teal/20">
          <CardContent className="p-3">
            <div className="mb-3">
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="h-3 w-3 sm:h-4 sm:w-4 animate-pulse text-logo-teal" />
                <h3 className="bg-gradient-to-r from-logo-teal via-electric-teal to-logo-blue bg-clip-text text-transparent animate-pulse font-bold text-xs sm:text-sm">
                  ✨ Your skills ✨
                </h3>
              </div>
            </div>
            <ul className="space-y-2 list-none">
              {(twinPersonalityState.extractedSkills.length > 0
                ? twinPersonalityState.extractedSkills
                : twinPersonalityState.conversationTopics.flatMap((topic) =>
                    topic.split(',').map((item: string) => item.trim())
                  )
              ).map((skill, index) => (
                <li
                  key={index}
                  className="text-[10px] sm:text-xs font-medium text-gray-800 dark:text-gray-100 flex items-center gap-2"
                >
                  <span className="text-green-500 font-bold">✓</span>
                  <span>{skill}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Share Interface */}
      <Card className="border-electric-teal/20 shadow-lg shadow-neural-blue/10 bg-gradient-to-r from-background to-neural-blue/3">
        <CardContent className="p-3 sm:p-4">
          <div className="relative">
            {inlineToastVisible && (
              <InlineToast message={inlineToastMessage} blink />
            )}

            <h3 className="font-semibold text-xs mb-2 flex items-center gap-2">
              <MessageCircle className="h-3 w-3 text-electric-teal" />
              Share with Your Twin
            </h3>
            <p className="text-[10px] sm:text-xs text-gray-600 dark:text-gray-300 mb-3">
              Share anything with your Twin to help it learn about you and your
              preferences.
            </p>

            {/* Quick Action Buttons */}

            <div className="space-y-3">
              {/* Display latest AI question from DB with a soft prompt */}
              {latestFollowUp &&
                !isProblematicFollowUp(latestFollowUp) &&
                latestFollowUp.aiTask && (
                  <div className="mb-2 text-[12px] text-muted-foreground">
                    <span className="italic">mmmh...</span>{" "}
                    <span className="font-medium text-xs sm:text-sm">
                      {String(latestFollowUp.aiTask)}
                    </span>
                  </div>
                )}

              <Textarea
                name="share_with_twin"
                autoComplete="off"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                className="min-h-[60px] sm:min-h-[80px] resize-none text-xs sm:text-sm"
              />

              <div className="flex justify-between items-center">
                <div className="flex gap-1 sm:gap-2">
                  {sharingOptions.map((option) => (
                    <Button
                      key={option.label}
                      variant="ghost"
                      size="sm"
                      className="flex-shrink-0 p-1 sm:p-2"
                      onClick={() => {
                        // Simple file upload placeholder
                        alert(`${option.label} upload feature coming soon!`);
                      }}
                    >
                      <option.icon
                        className={`h-3 w-3 sm:h-4 sm:w-4 ${option.color}`}
                      />
                    </Button>
                  ))}
                </div>
                <Button
                  onClick={handleSendMessage}
                  disabled={!inputText.trim()}
                  className="bg-gradient-to-r from-logo-teal to-logo-blue text-xs"
                  size="sm"
                >
                  <Send className="h-3 w-3 sm:h-4 sm:w-4 mr-2" />
                  Share with Twin
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default MyTwin;
