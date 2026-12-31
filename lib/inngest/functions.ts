import {inngest} from "@/lib/inngest/client";
import {NEWS_SUMMARY_EMAIL_PROMPT, PERSONALIZED_WELCOME_EMAIL_PROMPT} from "@/lib/inngest/prompts";
import {sendNewsSummaryEmail, sendWelcomeEmail} from "@/lib/nodemailer";
import {getAllUsersForNewsEmail} from "@/lib/actions/user.actions";
import {getNews} from "@/lib/actions/finnhub.actions";
import {getWatchlistSymbolsByEmail} from "@/lib/actions/watchlist.actions";
import { formatDateToday } from "@/lib/utils";

export const sendSignupEmail = inngest.createFunction(
    { id: 'sign-up-email', triggers: { event: 'app/user.created' } },
    async ({ event, step }) => {
        const userProfile = `
              ~ Country: ${event.data.country}
              ~Investment goals: ${event.data.investmentGoals}
              ~Risk tolerance: ${event.data.riskTolerance}
              ~Preferred industry: ${event.data.preferredIndustry}
        `
        const prompt = PERSONALIZED_WELCOME_EMAIL_PROMPT.replace('{{userProfile}}', userProfile)

        const response = await step.ai.infer('generate-welcome-intro', {
            model: step.ai.models.gemini({model: 'gemini-3.5-flash-lite'}),
            body: {
                contents: [
                    {
                        role: 'user',
                        parts: [{text: prompt}],
                    },
                ],
            },
        });
        await step.run('send-welcome-email', async () =>{
            const part = response.candidates?.[0]?. content?. parts?.[0];
            const introText = (part && 'text' in part ? part.text : null) || 'Thanks for joining Signalist. You know have the tools to track markets and make smarter moves.'
            const {data: {email, name}} = event
            return await sendWelcomeEmail({email, name, intro: introText});

        })
        return{
            success: true,
            message: 'Welcome message sent successfully!'
        }

    }
)

export const sendDailyNewsSummary = inngest.createFunction(
    { id: 'daily-news-summary', triggers: [{ event: 'app/send.daily.news' }, { cron: '0 12 * * *' }] },
    async ({ step }) => {
        const users = await step.run('get-all-users', getAllUsersForNewsEmail);
        if (!users || users.length === 0) return { success: false, message: 'No users found for news email.' };

        const userNews = await step.run('fetch-user-news', async () => {
            const results: { user: UserForNewsEmail; articles: MarketNewsArticle[] }[] = [];
            for (const user of users) {
                try {
                    const symbols = await getWatchlistSymbolsByEmail(user.email);
                    let articles = (await getNews(symbols)).slice(0, 6);
                    if (articles.length === 0) articles = (await getNews()).slice(0, 6);
                    results.push({ user, articles });
                } catch (e) {
                    console.error('daily-news: failed for', user.email, e);
                    results.push({ user, articles: [] });
                }
            }
            return results;
        });

        // Step 3: TODO summarize each user's news with AI
        const userNewsSummaries: { user: UserForNewsEmail; newsContent: string | null }[] = [];

        for (const {user, articles } of userNews) {
            if (articles.length === 0) continue;
            try{
                const prompt = NEWS_SUMMARY_EMAIL_PROMPT.replace('{{newsData}}', JSON.stringify(articles, null, 2));
                const response = await step.ai.infer(`summarize-news-${user.email}`,{
                    model: step.ai.models.gemini({model: 'gemini-3.5-flash-lite'}),
                    body: {
                        contents: [{role: 'user', parts: [{text: prompt}],}]
                    }
                });

                const part = response.candidates?.[0]?. content?. parts?.[0];

                const newsContent = (part && 'text' in part ? part.text : null) || null;
                userNewsSummaries.push({ user, newsContent });
            }catch(e){
                console.error('Summarised daily-news: failed for', user.email, e);
                userNewsSummaries.push({ user, newsContent: null });
            }
        }
        // Step 4: TODO send the emails
        for (const { user, newsContent } of userNewsSummaries) {
            if (!newsContent) continue;
            try {
                await step.run(`send-news-email-${user.id}`, async () => {
                    await sendNewsSummaryEmail({ email: user.email, date: formatDateToday(), newsContent });
                });
            } catch (e) {
                console.error('daily-news: send failed for', user.email, e);
            }
        }

        return { success: true, message: 'Daily news summary sent successfully' };
    }
);