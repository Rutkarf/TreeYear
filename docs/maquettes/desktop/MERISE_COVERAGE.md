# Merise → Mockup Desktop (couverture)

Structure **inchangée** : Navbar · bande 30/70 · bande 50/50 · Footer.

| Entité Merise | Zone mockup | Attributs exposés UI |
|---------------|-------------|----------------------|
| USER | Auth + navbar balance | LIB_PSEUDO, EML_EMAIL, COD_ROLE, COD_AUTH_PROVIDER, COD_AVATAR_*, NBR_M4T3R_BALANCE, BOL_DEMO |
| SESSION / LOGIN_ATTEMPT | Auth | CSRF, rate-limit, destroy session |
| TASK | CRUD 30% | COD_TASK, FK_USER, LIB_TITLE, TXT_DESCRIPTION, COD_STATUS, COD_PRIORITY, DAT_DUE, overdue T12, RG13 |
| TAG / TASK_TAG | CRUD chips | TAG visible |
| TREEYEAR | Navbar meta | year 2027, COD_TZ Europe/Paris |
| BAND | Shell + stairs | 7 bandes SLEEP…PERSO |
| THEME | Shell | thèmes / rotation |
| SLOT_BLOCK | Escalier 3D + HUD | COD_SLOT, COD_BAND, NBR_BLOCK_INDEX, COD_SLOT_STATUS, APPLY, reward, faucet flags |
| FAUCET_CLAIM | Shell + Claim footer | FK_SLOT UNIQUE, amount=1, tax 5% |
| CHALLENGE | Championship | wager 1–100, challenger/opponent, metric, status |
| LEADERBOARD_CACHE | Championship stats | all_time, day_24h, streak |
| SKUAD / LEAGUE / GUILD | Championship chips + footer | memberships |
| MINOTOR_PREF | Shell + minotOR 3D | tone safe_kind, silhouette |
| DISCORD_PUNCH | Shell | HELLO_1242 / BYE_1800 |
| NAME_MIRROR | Shell | miroir |
| WEEKLY_EXPORT | Footer Export | CSV JSON DOCX PPTX |
| ASSET_3D / AUDIO_REDEEM | Stairs / claim | marche_escalier, redeem |
| PLAYER_SEED | Footer | seed pool |

Figma : https://www.figma.com/design/Q1UwanmjSeiIPRcLknxchE  
HTML : `maquettes/desktop/index.html`
