// Joining the waitlist, for the big page and for the film. Says what's wrong, or that it worked
window.joinList = async (email) => {
  email = email.trim(); if (!email) return { wrong: 'Write your email first.' }; if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { wrong: 'That email isn’t finished yet.' }
  const [r] = await Promise.all([fetch('/waitlist', { method: 'POST', body: JSON.stringify({ email }), signal: AbortSignal.timeout(12000) }).catch(() => null), new Promise((ok) => setTimeout(ok, 900))])
  if (r?.status === 400) return { wrong: 'That email isn’t finished yet.' }; if (r?.status === 429) return { wrong: 'Too many from here at once. Try again in an hour.' }; if (!r?.ok) return { wrong: 'That didn’t get through. Press Join again.' }
  const { mail } = r.status === 201 ? await r.json().catch(() => ({})) : {}
  return { said: r.status === 200 ? 'You’re already on the list.' : 'You’re on the list.', next: mail ? 'Look in your email. The next one comes when it’s ready.' : undefined }
}
// Somebody signs thank you. Safari, and every browser on an iPhone, can only see through the second kind
window.thanksFilm = `/app/a/thanks1.${/Chrome|Firefox/.test(navigator.userAgent) ? 'webm' : 'mov'}`
