'use client'

import AuthForm from "@/components/auth/AuthForm";
import Dashboard from "@/components/Dashboard";
import { supabase } from "@/utils/supabase/client";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

const previewMessages = [
  { name: "Mika", text: "Final design notes are in the group chat.", tone: "wash-yellow" },
  { name: "Berto", text: "I can summarize the last 10 messages when you mention me.", tone: "wash-sky" },
  { name: "Jo", text: "Renamed the room for our launch sprint.", tone: "wash-sage" },
];

const previewRooms = ["General", "Client Review", "Design QA"];

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {

    // check initial session
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      setUser(session?.user ?? null)
      setLoading(false)
    }
    checkSession()

    // listen for changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, []);

  if (loading) return null;

  return (
    <main className="relative h-full w-full overflow-hidden paper font-sans text-pencil selection:bg-highlight">
      {user ? (
        <Dashboard />
      ) : (
        <div className="relative h-full overflow-y-auto overflow-x-hidden custom-scrollbar">
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full text-pencil/10"
            viewBox="0 0 1440 900"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M-20 180 C 220 90, 380 250, 620 150 S 1080 60, 1460 190" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="10 12" strokeLinecap="round" />
            <path d="M-20 720 C 240 610, 420 790, 700 680 S 1120 590, 1460 730" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="10 12" strokeLinecap="round" />
          </svg>

          <div className="relative z-10 min-h-full px-5 pb-10 pt-4 md:px-10 lg:px-12">
            <header className="mx-auto flex max-w-7xl items-center justify-between border-b-2 border-dashed border-pencil/25 pb-3">
              <div className="flex -rotate-1 items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-sketch border-2 border-pencil bg-highlight text-pencil shadow-hard-sm">
                  <svg
                    viewBox="0 0 24 24"
                    className="h-5 w-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4 20l4-1 11-11-3-3L5 16l-1 4z" />
                    <path d="M14 5l3 3" />
                  </svg>
                </span>
                <span className="font-hand text-2xl font-bold tracking-tight text-pencil">
                  Digital Tambayan
                </span>
              </div>
              <span className="hidden font-hand text-lg text-graphite sm:inline">
                ~ kwentuhan online ~
              </span>
            </header>

            <section className="mx-auto grid min-h-[calc(100vh-120px)] max-w-7xl items-center gap-10 py-10 lg:grid-cols-[0.92fr_1.08fr] lg:py-6">
              <div className="max-w-xl space-y-7">
                <div className="space-y-4">
                  <span className="sketch-tag text-sm">Real-time community chat</span>
                  <h1 className="font-hand text-6xl font-bold leading-[0.95] tracking-tight text-pencil md:text-8xl">
                    Digital <span className="text-terracotta">Tambayan</span>
                  </h1>
                  <p className="max-w-lg text-lg leading-8 text-pencil-soft">
                    A real-time community chat app with rooms, DMs, private nicknames, photo identity, admin controls, and a helpful AI companion for active groups.
                  </p>
                </div>

                <div id="signin" className="max-w-md">
                  <AuthForm />
                </div>
              </div>

              <div className="relative min-h-[560px]">
                <span
                  aria-hidden="true"
                  className="sketch-note absolute -top-5 right-8 hidden md:block"
                >
                  {"<- rough edges!"}
                </span>
                <span
                  aria-hidden="true"
                  className="sketch-note absolute -bottom-6 left-2 hidden md:block"
                >
                  {"just a sketch ~"}
                </span>

                <div className="sketch-card tilt-right relative ml-auto flex h-[560px] max-w-2xl overflow-hidden">
                  <aside className="hidden w-56 shrink-0 border-r-2 border-dashed border-pencil/25 paper p-4 md:block">
                    <div className="mb-4 flex items-center justify-between">
                      <span className="font-hand text-2xl font-bold text-pencil">Messages</span>
                      <span className="sketch-badge" aria-hidden="true">3</span>
                    </div>
                    <div className="mb-4 rounded-sketch-sm border-2 border-dashed border-pencil/30 bg-paper-warm px-3 py-2 font-hand text-base text-graphite">
                      Search rooms
                    </div>
                    <div className="space-y-2">
                      {previewRooms.map((room, index) => (
                        <div
                          key={room}
                          className={`rounded-sketch-sm px-3 py-2 ${index === 1 ? 'border-2 border-pencil bg-highlight/70 shadow-hard-sm' : 'border-2 border-transparent'}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-hand text-lg font-semibold leading-tight text-pencil">{room}</span>
                            {index === 1 && <span className="h-2 w-2 shrink-0 rounded-full bg-terracotta" aria-hidden="true" />}
                          </div>
                          <p className="mt-1 truncate text-sm text-graphite">Latest message preview</p>
                        </div>
                      ))}
                    </div>
                  </aside>

                  <div className="flex min-w-0 flex-1 flex-col bg-paper-warm">
                    <div className="flex items-center justify-between border-b-2 border-dashed border-pencil/25 px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="sketch-avatar h-10 w-10 bg-sky/20 text-lg">CR</div>
                        <div>
                          <h2 className="font-hand text-2xl font-bold text-pencil">Client Review</h2>
                          <p className="text-sm text-graphite">8 members, 2 typing</p>
                        </div>
                      </div>
                      <button type="button" className="sketch-btn sketch-btn-sm sketch-btn-ghost">
                        Members
                      </button>
                    </div>

                    <div className="flex-1 space-y-4 overflow-hidden p-5">
                      {previewMessages.map((message, index) => (
                        <div key={message.name} className={`flex gap-3 ${index === 2 ? 'justify-end' : ''}`}>
                          {index !== 2 && (
                            <div className="sketch-avatar h-8 w-8 bg-highlight/70 text-base">
                              {message.name.charAt(0)}
                            </div>
                          )}
                          <div className={`max-w-[78%] rounded-sketch border-2 border-pencil px-4 py-3 text-sm leading-6 text-pencil shadow-hard-sm ${message.tone} ${index === 2 ? 'tilt-left-sm' : ''}`}>
                            <div className="mb-1 font-hand text-base font-semibold text-pencil-soft">{message.name}</div>
                            {message.text}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="border-t-2 border-dashed border-pencil/25 paper p-4">
                      <div className="flex items-center gap-3 rounded-sketch-sm border-2 border-pencil bg-paper-warm px-4 py-3 text-sm text-graphite">
                        Write a message
                        <span className="ml-auto font-hand text-lg font-semibold text-terracotta">Send</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </main>
  );
}
