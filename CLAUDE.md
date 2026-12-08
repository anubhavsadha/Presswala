# Notes for Claude sessions on this repo

## Open owner to-dos: remind the owner at the start of EVERY reply until done

- [ ] **Add `SUPPORT_PHONE` on Vercel** (project `istrify`, team `readiv`): Settings →
  Environment Variables → Add `SUPPORT_PHONE` = the owner's 10-digit WhatsApp number →
  Save → Deployments → ⋯ → Redeploy. It powers the "Forgot password? WhatsApp us" link on
  the login page (`app/login/page.tsx`). Until then the page says "Message Istrify".
  **How to verify it is done:** the Vercel project's environment variables include
  `SUPPORT_PHONE` and the latest production deployment was created after it was added.
  Only then remove this item (and tell the owner it is confirmed).
