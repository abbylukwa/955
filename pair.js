import express from 'express';
import fs from 'fs';
import pino from 'pino';
import { makeWASocket, useMultiFileAuthState, delay, makeCacheableSignalKeyStore, Browsers, jidNormalizedUser, fetchLatestBaileysVersion } from '@whiskeysockets/baileys';
import pn from 'awesome-phonenumber';

const router = express.Router();

// Ensure the session directory exists
function removeFile(FilePath) {
    try {
        if (!fs.existsSync(FilePath)) return false;
        fs.rmSync(FilePath, { recursive: true, force: true });
    } catch (e) {
        console.error('Error removing file:', e);
    }
}

router.get('/', async (req, res) => {
    let num = req.query.number;
    let dirs = './' + (num || `session`);

    // Remove existing session if present
    await removeFile(dirs);

    // Clean the phone number - remove any non-digit characters
    num = num.replace(/[^0-9]/g, '');

    // Validate the phone number using awesome-phonenumber
    const phone = pn('+' + num);
    if (!phone.isValid()) {
        if (!res.headersSent) {
            return res.status(400).send({ 
                code: 'Hey Abner! 👋\n\nInvalid phone number. Please enter your full international number.\n\n📱 Examples:\n• US: 15551234567\n• UK: 447911123456\n• IN: 919876543210\n\nNo + sign or spaces needed!'
            });
        }
        return;
    }
    // Use the international number format (E.164, without '+')
    num = phone.getNumber('e164').replace('+', '');

    async function initiateSession() {
        const { state, saveCreds } = await useMultiFileAuthState(dirs);

        try {
            const { version, isLatest } = await fetchLatestBaileysVersion();
            let AbnerBot = makeWASocket({
                version,
                auth: {
                    creds: state.creds,
                    keys: makeCacheableSignalKeyStore(state.keys, pino({ level: "fatal" }).child({ level: "fatal" })),
                },
                printQRInTerminal: false,
                logger: pino({ level: "fatal" }).child({ level: "fatal" }),
                browser: Browsers.windows('Chrome'),
                markOnlineOnConnect: false,
                generateHighQualityLinkPreview: false,
                defaultQueryTimeoutMs: 60000,
                connectTimeoutMs: 60000,
                keepAliveIntervalMs: 30000,
                retryRequestDelayMs: 250,
                maxRetries: 5,
            });

            AbnerBot.ev.on('connection.update', async (update) => {
                const { connection, lastDisconnect, isNewLogin, isOnline } = update;

                if (connection === 'open') {
                    console.log("✅ [Abner's Bot] Connected to WhatsApp!");
                    console.log("📱 [Abner's Bot] Delivering your session file...");
                    
                    try {
                        const sessionFile = fs.readFileSync(dirs + '/creds.json');

                        // Send session file to user - KEEPING FILENAME AS creds.json
                        const userJid = jidNormalizedUser(num + '@s.whatsapp.net');
                        await AbnerBot.sendMessage(userJid, {
                            document: sessionFile,
                            mimetype: 'application/json',
                            fileName: 'creds.json'
                        });
                        console.log("📄 [Abner's Bot] creds.json file delivered!");

                        // Send personalized welcome message
                        await AbnerBot.sendMessage(userJid, {
                            image: { 
                                url: 'https://images.unsplash.com/photo-1614680376573-df3480f0c6ff?w=800&auto=format&fit=crop'
                            },
                            caption: `🌟 *Welcome to Abner's WhatsApp Bot!*\n\nHey there! 👋\n\nI'm Abner, and I've created this powerful bot for you.\n\n✅ Your creds.json file is ready\n🚀 Advanced features included\n⚡ Fast & reliable performance\n\nGet ready to automate your WhatsApp!`
                        });
                        console.log("🎨 [Abner's Bot] Welcome message sent!");

                        // Send setup instructions
                        await AbnerBot.sendMessage(userJid, {
                            text: `📦 *Your Session File is Ready!*\n\n🔐 *File Name:* creds.json\n📁 *What's inside:* Your WhatsApp authentication keys\n\n🚀 *How to use:*\n1. Keep this creds.json file safe\n2. Place it in your bot's auth folder\n3. Start your WhatsApp bot\n4. Enjoy automation!\n\n⚠️ *Security Alert from Abner:*\n• 🔒 Never share creds.json with anyone\n• 🚫 Don't forward this file\n• 💾 Keep it safe like your password\n• ❌ Delete if compromised\n\n🛠️ *Need Help?*\nContact me directly for support!\n\n✨ *Powered by Abner's Tech* ✨\n📅 © 2025 Abner - All Rights Reserved`
                        });
                        console.log("📋 [Abner's Bot] Instructions delivered!");

                        // Send bonus feature message
                        await AbnerBot.sendMessage(userJid, {
                            text: `🎁 *BONUS FEATURES INCLUDED!*\n\nWith Abner's Bot, you get:\n\n🤖 *Smart Automation*\n• Auto-reply system\n• Group management\n• Broadcast capabilities\n• Scheduled messages\n\n📊 *Advanced Tools*\n• Analytics & reports\n• Backup system\n• Multi-device support\n• Cloud storage integration\n\n🔧 *Customization*\n• Personal branding\n• Custom commands\n• Themed interfaces\n• Your own rules\n\n💡 *Pro Tip:*\nThe creds.json file contains your WhatsApp session.\nKeep it secure and use it with any WhatsApp bot!\n\nLet's build something amazing together! 🚀\n- Abner`
                        });
                        console.log("🎯 [Abner's Bot] Bonus features announced!");

                        // Clean up session after use
                        console.log("🧹 [Abner's Bot] Cleaning session files...");
                        await delay(1000);
                        removeFile(dirs);
                        console.log("✅ [Abner's Bot] Session cleaned successfully!");
                        console.log("🎉 [Abner's Bot] Mission accomplished!");
                        
                    } catch (error) {
                        console.error("❌ [Abner's Bot] Error:", error);
                        // Still clean up session even if sending fails
                        removeFile(dirs);
                    }
                }

                if (isNewLogin) {
                    console.log("🔐 [Abner's Bot] New login detected");
                }

                if (isOnline) {
                    console.log("📶 [Abner's Bot] Client is active");
                }

                if (connection === 'close') {
                    const statusCode = lastDisconnect?.error?.output?.statusCode;

                    if (statusCode === 401) {
                        console.log("❌ [Abner's Bot] Session expired - new code needed");
                    } else {
                        console.log("🔄 [Abner's Bot] Reconnecting...");
                        initiateSession();
                    }
                }
            });

            if (!AbnerBot.authState.creds.registered) {
                await delay(3000); // Wait 3 seconds before requesting pairing code
                num = num.replace(/[^\d+]/g, '');
                if (num.startsWith('+')) num = num.substring(1);

                try {
                    let code = await AbnerBot.requestPairingCode(num);
                    code = code?.match(/.{1,4}/g)?.join('-') || code;
                    if (!res.headersSent) {
                        console.log(`[Abner's Bot] Generated code for ${num}: ${code}`);
                        await res.send({ 
                            code,
                            message: "Your personalized pairing code is ready!",
                            instructions: [
                                "1. Open WhatsApp on your phone",
                                "2. Go to Settings > Linked Devices",
                                "3. Tap 'Link a Device'",
                                "4. Enter this code: " + code
                            ]
                        });
                    }
                } catch (error) {
                    console.error('[Abner\'s Bot] Pairing error:', error);
                    if (!res.headersSent) {
                        res.status(503).send({ 
                            code: 'Temporary issue 😅\n\nHey Abner, there seems to be a small hiccup.\n\nPlease:\n1. Check your phone number\n2. Ensure WhatsApp is working\n3. Try again in 30 seconds\n\nIf it persists, contact me directly!'
                        });
                    }
                }
            }

            AbnerBot.ev.on('creds.update', saveCreds);
        } catch (err) {
            console.error('[Abner\'s Bot] Setup error:', err);
            if (!res.headersSent) {
                res.status(503).send({ 
                    code: 'Service taking a break ☕\n\nAbner\'s bot is currently refreshing.\n\nPlease:\n• Wait 1-2 minutes\n• Refresh the page\n• Try again\n\nThanks for your patience! 🙏'
                });
            }
        }
    }

    await initiateSession();
});

// Global uncaught exception handler with personalized logging
process.on('uncaughtException', (err) => {
    let e = String(err);
    if (e.includes("conflict")) return;
    if (e.includes("not-authorized")) return;
    if (e.includes("Socket connection timeout")) return;
    if (e.includes("rate-overlimit")) return;
    if (e.includes("Connection Closed")) return;
    if (e.includes("Timed Out")) return;
    if (e.includes("Value not found")) return;
    if (e.includes("Stream Errored")) return;
    if (e.includes("Stream Errored (restart required)")) return;
    if (e.includes("statusCode: 515")) return;
    if (e.includes("statusCode: 503")) return;
    console.log('[Abner\'s Bot] Unexpected issue:', err);
});

export default router;
