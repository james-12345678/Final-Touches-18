import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";
import { userReflectionEventBus } from "@/lib/userReflectionEventBus";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { X } from "lucide-react";

const MovingAvatar = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [showModal, setShowModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [twinData, setTwinData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [conversationInput, setConversationInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reflectionResponse, setReflectionResponse] = useState<string | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const angleRef = useRef<number>(0);

  // Listen for SignalR user reflection responses
  useEffect(() => {
    const handler = (ev: Event) => {
      try {
        const ce = ev as CustomEvent<any>;
        const d = ce.detail;

        console.log('[MovingAvatar] User reflection response received:', {
          responseLength: d?.aiResponse?.length || 0,
        });

        if (!d || !d.aiResponse) {
          console.warn('[MovingAvatar] Event missing aiResponse, ignoring');
          return;
        }

        const responseText = String(d.aiResponse).trim();
        setReflectionResponse(responseText);
        try { toast({ title: 'Reflection received', duration: 3000 }); } catch (e) {}
      } catch (e) {
        console.debug('userReflection handler error', e);
      }
    };
    userReflectionEventBus.addEventListener('userReflection', handler as EventListener);

    return () => {
      userReflectionEventBus.removeEventListener('userReflection', handler as EventListener);
    };
  }, [toast]);

  // Function to extract skills from personality/summary text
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

  // Function to extract experience from personality/summary text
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


  // Circular/revolving movement animation
  useEffect(() => {
    const animate = () => {
      const avatarSize = 64; // Avatar width/height
      const headerHeight = 80; // Approximate sticky header height (DashboardLayout header)
      const moveDistance = (window.innerHeight - headerHeight) / 2 - 50; // Move from near bottom to header boundary

      // Keep avatar on the right side
      const x = window.innerWidth - avatarSize - 30; // 30px from right edge

      // Get vertical center, but constrain so avatar bounces at header level
      const centerY = (window.innerHeight + headerHeight) / 2;

      // Oscillate up and down using sine wave, with header as upper boundary
      let y = centerY + moveDistance * Math.sin(angleRef.current) - avatarSize / 2;

      // Constrain y position: minimum is header height, maximum is window height minus avatar size
      y = Math.max(headerHeight, Math.min(y, window.innerHeight - avatarSize));

      setPosition({
        x: Math.max(0, Math.min(x, window.innerWidth - avatarSize)),
        y: y,
      });

      // Increment angle for smooth oscillation
      angleRef.current += Math.PI / 1440; // Very slow up/down motion (~24 seconds per full cycle)

      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  const fetchWhoYouAre = async () => {
    if (!user || !user.id) {
      setError("User ID not available");
      return;
    }

    setIsLoading(true);
    setError(null);

    const endpoint = `api/user-inferences/api/user-inferences/summaries`;

    try {
      const response = await apiFetch(endpoint);
      const text = await response.text();
      const data = text ? JSON.parse(text) : null;

      if (!response.ok) {
        setError(data?.message || text || `HTTP ${response.status}`);
        return;
      }

      setTwinData(data);
    } catch (err) {
      console.error("Error fetching who you are:", err);
      setError("Failed to fetch personality data. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAvatarClick = () => {
    setShowModal(true);
    fetchWhoYouAre();
  };

  const handleConversationSubmit = async () => {
    if (!conversationInput.trim()) return;

    setIsSubmitting(true);
    setReflectionResponse(null);
    try {
      const payload = {
        biographyMilestoneId: 0,
        conversationId: "3fa85f64-5717-4562-b3fc-2c963f66afa6",
        aiResponse: null,
        answer: conversationInput.trim(),
      };

      console.log('[MovingAvatar] Posting to api/user-reflection/generate-user-reflection', payload);

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      };

      try {
        const storedToken = localStorage.getItem('auth_token');
        if (storedToken) {
          headers['Authorization'] = `Bearer ${storedToken}`;
        }
      } catch (e) {
        console.debug('Failed to get auth token:', e);
      }

      // Retry logic with exponential backoff
      const maxRetries = 3;
      let lastError: any = null;
      let res: Response | null = null;

      for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
          console.log(`[MovingAvatar] Attempt ${attempt + 1}/${maxRetries}`);

          res = await fetch('/api/user-reflection/generate-user-reflection', {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
            credentials: 'include',
          });

          console.log('[MovingAvatar] Response status:', res?.status, 'ok:', res?.ok);

          // If successful, break out of retry loop
          if (res && (res.ok || res.status < 500)) {
            break;
          }

          // If server error (5xx), retry
          if (res && res.status >= 500) {
            lastError = `HTTP ${res.status}`;
            if (attempt < maxRetries - 1) {
              const delayMs = Math.min(1000 * Math.pow(2, attempt), 10000);
              console.log(`[MovingAvatar] Server error, retrying in ${delayMs}ms`);
              await new Promise(resolve => setTimeout(resolve, delayMs));
              continue;
            }
          }
          break;
        } catch (err) {
          lastError = err;
          if (attempt < maxRetries - 1) {
            const delayMs = Math.min(1000 * Math.pow(2, attempt), 10000);
            console.log(`[MovingAvatar] Network error, retrying in ${delayMs}ms`, err);
            await new Promise(resolve => setTimeout(resolve, delayMs));
            continue;
          }
          break;
        }
      }

      if (!res) {
        console.error('[MovingAvatar] No response received after retries', lastError);
        try { toast({ title: 'Network error while submitting. Please try again.', duration: 6000 }); } catch (e) {}
        return;
      }

      let data: any = null;
      try { data = await res.json().catch(() => null); } catch (e) {
        console.error('[MovingAvatar] JSON parse error:', e);
        data = null;
      }

      console.log('[MovingAvatar] Response data:', data);

      if (!res.ok) {
        const msg = (data && (data.message || data.error)) || `HTTP ${res.status}`;
        console.error('[MovingAvatar] Request failed:', msg);
        try { toast({ title: 'Submission failed', description: String(msg), duration: 6000 }); } catch (e) {}
        return;
      }

      // Extract AI response from response (like TwinCourses does)
      const extractedResponse = data?.aiResponse || data?.ai_response || data?.AIResponse || data?.response || null;

      console.log('[MovingAvatar] Extracted response:', extractedResponse);

      // Success: apply the extracted response from POST response immediately (like TwinCourses does)
      // SignalR will still work as a real-time update if it arrives
      if (extractedResponse) {
        try {
          const responseText = String(extractedResponse).trim();
          setReflectionResponse(responseText);
          try { toast({ title: 'Response received', duration: 3000 }); } catch (e) {}
        } catch (e) {
          console.debug('Failed to apply extracted response', e);
        }
      }

      setConversationInput("");
    } catch (err) {
      console.error('Submit error', err);
      try { toast({ title: 'Error submitting response', duration: 6000 }); } catch (e) {}
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      {/* Moving Avatar Button */}
      <div className="fixed z-20 pointer-events-auto" style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
      }}>
        <button
          onClick={handleAvatarClick}
          className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-br from-electric-teal to-neural-blue flex flex-col items-center justify-center text-white shadow-lg hover:shadow-2xl ring-2 ring-ai-accent/30 hover:ring-ai-accent/50 transition-all duration-200 cursor-pointer hover:scale-110 relative"
          title={`${user?.name || 'User'} - Living CV - Click to capture your personality`}
        >
          <img
            src="https://cdn.builder.io/api/v1/image/assets%2F9eb589ffbc6c49358297f18e37def568%2F0fb538707ff246ea959191443a319ae0?format=webp&width=800"
            alt="Living CV Avatar"
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full object-cover"
          />
        </button>
        {user?.name && (
          <div className="absolute top-full mt-2 left-1/2 transform -translate-x-1/2 max-w-32 text-center break-words bg-logo-teal text-white text-xs font-semibold px-2 py-1 rounded-md shadow-md">
            {user.name} Living CV
          </div>
        )}
      </div>

      {/* Modal for showing data */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto p-4">
          <DialogHeader className="sr-only">
            <DialogTitle>Your Living CV</DialogTitle>
          </DialogHeader>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-8 h-8 border-3 border-electric-teal border-t-transparent rounded-full animate-spin" />
            </div>
          ) : error ? (
            <Card className="p-4 bg-red-50 border-red-200">
              <p className="text-xs text-red-600">{error}</p>
              <Button
                onClick={fetchWhoYouAre}
                className="mt-2 w-full text-xs"
                size="sm"
              >
                Try Again
              </Button>
            </Card>
          ) : twinData ? (
            <div className="space-y-4">
              {/* Header Section */}
              <div className="border-b pb-4">
                <div className="flex items-start gap-3">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-electric-teal to-neural-blue flex-shrink-0 overflow-hidden ring-2 ring-electric-teal">
                    <img
                      src="https://cdn.builder.io/api/v1/image/assets%2F9eb589ffbc6c49358297f18e37def568%2F0fb538707ff246ea959191443a319ae0?format=webp&width=800"
                      alt="Profile"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1">
                    <h2 className="text-base font-bold text-black">
                      {user?.name || "User"}
                    </h2>
                    {twinData.title && (
                      <p className="text-xs text-black/70 mt-1">
                        {twinData.title}
                      </p>
                    )}
                    {twinData.summary && (
                      <p className="text-xs text-black/70 mt-2 leading-loose">
                        {twinData.summary}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Personality, Skills, and Experience Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* Personality Card */}
                <Card className="p-4 border border-electric-teal/20 bg-gradient-to-br from-electric-teal/5 to-transparent">
                  <div className="space-y-3">
                    <div>
                      <h3 className="font-bold text-sm text-black mb-2 flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-electric-teal" />
                        Personality
                      </h3>
                    </div>

                    {/* Personality/Title */}
                    {twinData.personality && (
                      <div>
                        <p className="text-[11px] text-black/80 leading-relaxed font-normal break-words">
                          {twinData.personality}
                        </p>
                      </div>
                    )}

                    {/* Key Traits */}
                    {twinData.traits && (
                      <div>
                        <ul className="space-y-1">
                          {Array.isArray(twinData.traits)
                            ? twinData.traits.slice(0, 5).map((trait: string, idx: number) => (
                                <li key={idx} className="text-[11px] text-black/80 flex items-start gap-2">
                                  <span className="text-electric-teal mt-0.5">•</span>
                                  <span>{trait}</span>
                                </li>
                              ))
                            : null}
                        </ul>
                      </div>
                    )}
                  </div>
                </Card>
                {/* Skills Card */}
                <Card className="p-4 border border-neural-blue/20 bg-gradient-to-br from-neural-blue/5 to-transparent">
                  <div className="space-y-3">
                    <h3 className="font-bold text-sm text-black mb-2 flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-neural-blue" />
                      Skills
                    </h3>

                    {(() => {
                      // Use existing skills if available, otherwise extract from summary
                      const skillsToDisplay = (twinData.skills || twinData.competencies)
                        ? (twinData.skills || twinData.competencies)
                        : (twinData.summary ? extractSkillsFromPersonality(String(twinData.summary)) : null);

                      if (skillsToDisplay) {
                        return (
                          <ul className="space-y-1">
                            {Array.isArray(skillsToDisplay) ? (
                              skillsToDisplay.slice(0, 6).map((skill: any, idx: number) => (
                                <li key={idx} className="text-xs text-black flex items-start gap-2">
                                  <span className="text-neural-blue mt-0.5">•</span>
                                  <span>
                                    {typeof skill === "string" ? skill : skill.name}
                                    {skill.proficiency && (
                                      <span className="text-black/60 ml-1">
                                        ({skill.proficiency})
                                      </span>
                                    )}
                                  </span>
                                </li>
                              ))
                            ) : typeof skillsToDisplay === "string" ? (
                              <li className="text-xs text-black flex items-start gap-2">
                                <span className="text-neural-blue mt-0.5">•</span>
                                <span>{skillsToDisplay}</span>
                              </li>
                            ) : null}
                          </ul>
                        );
                      }
                      return <p className="text-xs text-black/60">No skills added yet</p>;
                    })()}
                  </div>
                </Card>

                {/* Experience Card */}
                <Card className="p-4 border border-cyan-500/20 bg-gradient-to-br from-cyan-500/5 to-transparent">
                  <div className="space-y-3">
                    <h3 className="font-bold text-sm text-black mb-2 flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-cyan-500" />
                      Experience
                    </h3>

                    {(twinData.experience || twinData.experiences) ? (
                      <ul className="space-y-1">
                        {Array.isArray(twinData.experience || twinData.experiences) ? (
                          (twinData.experience || twinData.experiences).slice(0, 3).map(
                            (exp: any, idx: number) => (
                              <li key={idx} className="text-xs text-black flex items-start gap-2">
                                <span className="text-cyan-500 mt-0.5">•</span>
                                <span>
                                  {exp.title || exp.role}
                                  {(exp.company || exp.organization) && (
                                    <span className="text-black/60">
                                      {" "}at {exp.company || exp.organization}
                                    </span>
                                  )}
                                  {(exp.period || exp.duration) && (
                                    <span className="text-black/50">
                                      {" "}({exp.period || exp.duration})
                                    </span>
                                  )}
                                </span>
                              </li>
                            )
                          )
                        ) : typeof twinData.experience === "string" ? (
                          <li className="text-xs text-black flex items-start gap-2">
                            <span className="text-cyan-500 mt-0.5">•</span>
                            <span>{twinData.experience}</span>
                          </li>
                        ) : null}
                      </ul>
                    ) : (
                      <p className="text-xs text-black/60">No experience added yet</p>
                    )}
                  </div>
                </Card>
              </div>

              {/* Empty State */}
              {!twinData.summary &&
                !twinData.skills &&
                !twinData.experience &&
                !twinData.traits && (
                  <Card className="p-4 border border-black/10">
                    <p className="text-xs text-black/60 text-center">
                      Your CV data is being built. Answer more questions in the Capture Your
                      Personality section to populate your Living CV.
                    </p>
                  </Card>
                )}

              {/* Conversation Section */}
              <div className="border-t pt-4 mt-4">
                <p className="text-xs text-black/70 mb-3 text-center leading-relaxed">
                  I am {user?.name || "User"} Living CV. You can send any question to digitize your skills on any field like marketing, management etc
                </p>
                <div className="space-y-2">
                  {/* Display reflection response if available */}
                  {reflectionResponse && (
                    <div className="mb-3 p-3 bg-electric-teal/5 border-l-2 border-electric-teal rounded">
                      <p className="text-xs text-black/80 leading-relaxed">
                        {reflectionResponse}
                      </p>
                    </div>
                  )}

                  <Textarea
                    placeholder=""
                    value={conversationInput}
                    onChange={(e) => setConversationInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleConversationSubmit();
                      }
                    }}
                    className="resize-none text-xs"
                    rows={3}
                  />
                  <Button
                    onClick={handleConversationSubmit}
                    disabled={!conversationInput.trim() || isSubmitting}
                    className="w-full text-xs"
                  >
                    {isSubmitting ? "Submitting..." : "Submit"}
                  </Button>
                </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default MovingAvatar;
