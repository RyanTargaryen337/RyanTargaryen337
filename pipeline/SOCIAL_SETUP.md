# Connecting TikTok, YouTube Shorts and Instagram/Facebook to Postiz

Postiz runs on your own computer. Each network needs a **developer app** that you create under your own account. The app gives you a client ID and secret for Postiz's `.env` file. You then click **Add Channel** in Postiz and log in to the network.

Work through the steps in order. Step 0 is needed by every network after it.

> **Keys and secrets:** never paste them into a chat. Type them into the `.env` file on your computer yourself, or into the setup form when Claude asks for them.

---

## Step 0: a public HTTPS address for your Postiz

| Network | Why it needs a public address |
|---|---|
| TikTok | Only accepts `https://` return addresses, on a domain you've verified you own |
| Instagram / Facebook | Meta's servers download each clip from a link to your Postiz, so the link must be reachable from the internet |
| YouTube | Doesn't need one (videos are uploaded directly), but using the same address everywhere keeps things simple |

The free way to get one is a **Cloudflare Tunnel**: a small program on your computer gives Postiz an address like `https://postiz.yourdomain.com`. You don't need to open ports on your router.

1. **Create a free Cloudflare account** at <https://dash.cloudflare.com/sign-up>.
2. **Get a domain on Cloudflare.** Either buy one through Cloudflare Registrar (about $10/year for a `.com`), or add a domain you already own and switch its nameservers to Cloudflare as instructed.
3. **Choose the Postiz address**, e.g. `postiz.yourdomain.com`. The rest of this guide calls it **`POSTIZ_URL`** (e.g. `https://postiz.yourdomain.com`).
4. **Publish a Terms of Service page and a Privacy Policy page** on that domain, e.g. `https://yourdomain.com/terms` and `https://yourdomain.com/privacy`. TikTok and Meta both ask for them. A simple free option is Cloudflare Pages. Claude can write both pages and set up the hosting.

Claude installs the tunnel itself (`cloudflared`) on your computer, together with Postiz.

> The posts only go out while your computer is on and Postiz is running, because the tunnel lives on your computer.

---

## Step 1: YouTube Shorts (simplest; about 15 minutes)

1. **Create a project.** Open <https://console.cloud.google.com/>, create a new project (e.g. "Postiz") and select it.
2. **Enable the APIs.** Under **APIs & Services › Library**, enable:
   - **YouTube Data API v3**
   - **YouTube Analytics API**
   - **YouTube Reporting API**
3. **Set up the consent screen.** Under **APIs & Services › OAuth consent screen** (also called **Google Auth Platform**):
   - Choose **External**.
   - Fill in the app name and your email.
   - Under **Audience › Test users**, add the Google account that owns your YouTube channel.
   - Leave the app in **Testing**. You don't need to publish or verify it to post to your own channel.
4. **Create the OAuth client.** Under **APIs & Services › Credentials › Create credentials › OAuth client ID**:
   - Application type: **Web application**
   - Authorized redirect URI: `POSTIZ_URL/integrations/social/youtube`
5. **Copy the client ID and client secret.** They go into Postiz's `.env`:
   ```
   YOUTUBE_CLIENT_ID="..."
   YOUTUBE_CLIENT_SECRET="..."
   ```

Notes:
- **Shorts:** YouTube treats vertical videos of 3 minutes or less as Shorts automatically, so use the pipeline's `--vertical`.
- **Brand Account channels** need an extra trusted-app step in Google Workspace admin. See the Brand Accounts section of [Postiz's YouTube guide](https://docs.postiz.com/self-host/providers/youtube).
- **Weekly reconnect:** while the app is in Testing, Google expires the login after about 7 days, so you'll need to reconnect YouTube in Postiz weekly. Publishing the app (in the consent screen) removes this, but Google may then ask for verification.

---

## Step 2: Instagram and Facebook (one Meta app; about 30 minutes plus Meta's review time)

**Before you start:**
- Your Instagram must be a **Business or Creator (professional) account**: Instagram app › Settings › Account type and tools.
- It must be **linked to a Facebook Page**: Facebook Page › Settings › Linked accounts.

1. **Create the app.** Go to <https://developers.facebook.com/apps/>, log in, and click **Create app**:
   - Pick your business portfolio, or create one.
   - On "Add use cases", choose the **All** filter, then at the bottom choose **Other** › **Business** app type.
   - Fill in the details and create the app.
2. **Fill in basic settings.** Under **App settings › Basic**:
   - Privacy Policy URL and Terms of Service URL (from Step 0)
   - App icon
   - Category
3. **Add Facebook Login for Business.** Under **Products**, add **Facebook Login for Business**, then add these **Valid OAuth Redirect URIs**:
   ```
   POSTIZ_URL/integrations/social/facebook
   POSTIZ_URL/integrations/social/instagram
   ```
4. **Request permissions.** Under **App Review › Permissions and features**, request these:
   - **Instagram:** `instagram_basic`, `instagram_content_publish`, `instagram_manage_comments`, `instagram_manage_insights`
   - **Facebook Pages:** `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `pages_manage_engagement`, `read_insights`
   - **Both:** `business_management`
5. **Add your accounts as testers.** Under **App roles › Roles**, add your Instagram account as an **Instagram Tester**. Then accept the invite in Instagram (Settings › Apps and websites).
6. **Copy the App ID and App Secret.** They're under **App settings › Basic**:
   ```
   FACEBOOK_APP_ID="..."
   FACEBOOK_APP_SECRET="..."
   ```
7. **Switch the app to Live** (toggle at the top of the dashboard) once the settings from step 2 are filled in. In Development mode, posts made through the app are only visible to people with a role on the app.

**Meta review:** to make posts publicly visible, Meta may ask you to verify your business and submit the permissions for App Review. That can take from a few days to a couple of weeks. You can connect and test with your own accounts before it's done.

---

## Step 3: TikTok (most involved; TikTok reviews the app)

1. **Create a developer account.** Sign in at <https://developers.tiktok.com/> with your TikTok account.
2. **Create the app.** Under **Manage apps › Connect an app**:
   - Name it, e.g. "Clip scheduler".
   - Fill in the description, category, icon, and the **Terms of Service** and **Privacy Policy** URLs from Step 0.
   - Platform: **Web**, with your website URL (`https://yourdomain.com`).
3. **Verify your domain.** Under **URL properties**, add your domain and verify it, either with the DNS record TikTok gives you (add it in Cloudflare's DNS page) or by uploading their file to your site. Claude can do the Cloudflare part once connected.
4. **Add products:**
   - **Login Kit**, with redirect URI `POSTIZ_URL/integrations/social/tiktok`. It must be `https://`.
   - **Content Posting API**, with **Direct Post** turned on.
5. **Add scopes:** `user.info.basic`, `user.info.profile`, `video.create`, `video.upload`, `video.publish`.
6. **Copy the Client key and Client secret** into Postiz's `.env`:
   ```
   TIKTOK_CLIENT_ID="..."      # the Client key, 16 characters
   TIKTOK_CLIENT_SECRET="..."  # 32 characters
   ```
7. **Submit for review.** TikTok reviews new apps, which takes a few days, and asks for a short demo video of the login and posting flow. Claude can help you record the steps once Postiz runs on your computer.

**Private-only until TikTok's audit:** even after the app is approved, TikTok makes every post **private (only you can see it)** until the app also passes TikTok's separate *Direct Post audit*. Until then it allows at most 5 posting accounts a day, and those accounts must be set to private. The alternative is Postiz's **Upload without posting** option: the clip lands in your TikTok inbox and you publish it from the TikTok app, which works without the audit.

---

## When you're done

These lines go in Postiz's `.env` on your computer. Claude creates the file with these names empty, and you fill them in:

```
MAIN_URL="https://postiz.yourdomain.com"
FRONTEND_URL="https://postiz.yourdomain.com"
NEXT_PUBLIC_BACKEND_URL="https://postiz.yourdomain.com/api"
YOUTUBE_CLIENT_ID=""
YOUTUBE_CLIENT_SECRET=""
FACEBOOK_APP_ID=""
FACEBOOK_APP_SECRET=""
TIKTOK_CLIENT_ID=""
TIKTOK_CLIENT_SECRET=""
```

Then restart Postiz. In Postiz, click **Add Channel** and pick YouTube, Instagram, Facebook Page or TikTok. Each one sends you to that network to log in and approve access.

You don't need all three at once. Start with YouTube (no review, works the same day), then Meta, then TikTok while its review runs.

| | Return address (redirect URI) | `.env` keys | Review before public posts? |
|---|---|---|---|
| YouTube | `POSTIZ_URL/integrations/social/youtube` | `YOUTUBE_CLIENT_ID/SECRET` | No (re-login weekly while in Testing) |
| Instagram | `POSTIZ_URL/integrations/social/instagram` | `FACEBOOK_APP_ID/SECRET` | Meta App Review, possibly business verification |
| Facebook Page | `POSTIZ_URL/integrations/social/facebook` | `FACEBOOK_APP_ID/SECRET` | Meta App Review, possibly business verification |
| TikTok | `POSTIZ_URL/integrations/social/tiktok` (https) | `TIKTOK_CLIENT_ID/SECRET` | App review, then the Direct Post audit for public posts |

Sources: Postiz's provider guides for [YouTube](https://docs.postiz.com/self-host/providers/youtube), [Instagram](https://docs.postiz.com/self-host/providers/instagram), [Facebook](https://docs.postiz.com/self-host/providers/facebook) and [TikTok](https://docs.postiz.com/self-host/providers/tiktok); TikTok's [Login Kit redirect URI rules](https://developers.tiktok.com/doc/login-kit-web/); and Postiz's code, which sends Instagram (`video_url`) and Facebook (`file_url`) media to Meta as links.
