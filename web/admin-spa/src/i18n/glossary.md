# Admin UI glossary

This glossary fixes the terminology of the admin UI in its seven languages: French (`fr`),
English (`en`), Simplified Chinese (`zh-CN`, the source), Traditional Chinese for Taiwan (`zh-TW`),
Japanese (`ja`), German (`de`) and Italian (`it`). Every translator, human or automated, uses it so
that one concept keeps one name across all screens.

Order of precedence when a choice is needed:

1. This glossary.
2. The translation memory built from the earlier `en` / `zh-TW` locale files (PR #424). It is a
   reference for wording, not an authority: where it disagrees with this glossary (for example
   `API Key` in title case, `Abnormal` for 异常, 並發 or 分組 in `zh-TW`), the glossary wins.
3. The established vocabulary of the major cloud consoles (AWS, Google Cloud, Azure) in that
   language.

The `zh-CN` column gives the source term as the UI writes it today; `zh-CN` text is never changed.

## Terms that stay untranslated

These stay in their original form in every language, including `ja` and `zh-TW`, because they are
product names, protocol names or identifiers that users type, search for or see in upstream
documentation and error messages. Translating them would break that link.

- **Products and platforms:** Claude, Claude Code, Claude Console, Anthropic, Opus, Sonnet, Haiku,
  Gemini, Gemini CLI, Gemini API, Vertex AI, OpenAI, OpenAI-Responses, Codex, Azure OpenAI,
  AWS Bedrock, Droid, Factory, Grok, CCR, Antigravity. Plan names (Pro, Max, Team, Enterprise) too.
- **Protocols and standards:** OAuth, LDAP, SMTP, HTTP, HTTPS, SOCKS5, SSE, JSON, JWT, URL, ID,
  Base64, User-Agent, RPM, TPM, HTTP status codes (429, 529, 5xx).
- **Credentials with a product name:** Setup Token (the Claude Code credential), API Key only inside
  the Chinese columns (see the table: other languages translate it).
- **Notification services:** Webhook (lower case `webhook` in running text in `en`, `fr`, `it`),
  Telegram, Bark, Slack, Discord. The Chinese services take their official Latin names outside
  Chinese: 钉钉 = DingTalk, 飞书 = Feishu, 企业微信 = WeCom (`zh-TW`: 釘釘, 飛書, 企業微信).
- **Code and values:** the `cr_` key prefix, model IDs (`claude-sonnet-4-…`), environment
  variable names, header names, commands, file paths. Never translate anything in `code` style.

## Glossary

Grouped by domain. A slash separates forms used in different contexts (noun / verb, singular /
state); the note says which is which.

| zh-CN | en | fr | zh-TW | ja | de | it | note |
|---|---|---|---|---|---|---|---|
| 账户 / 账号 | account | compte | 帳戶 | アカウント | Konto | account | Upstream AI account managed by the relay. The source mixes 账户 and 账号 for the same thing: one term in every other language (`zh-TW` 帳戶, as in the AWS, Google Cloud and Microsoft Taiwan consoles). `it`: masculine, invariable (gli account). `de` plural: Konten |
| 账户类型 | account type | type de compte | 帳戶類型 | アカウントの種類 | Kontotyp | tipo di account | |
| 账户名称 | account name | nom du compte | 帳戶名稱 | アカウント名 | Kontoname | nome dell'account | |
| 服务账户 | service account | compte de service | 服務帳戶 | サービスアカウント | Dienstkonto | account di servizio | Google Cloud term |
| API Key | API key | clé d'API | API Key | API キー | API-Schlüssel | chiave API | A client key issued by the relay (`cr_…`). Plural: clés d'API, API-Schlüssel, chiavi API. Stays `API Key` in the Chinese columns, as in the source |
| 密钥 | key / secret | clé / secret | 金鑰 | キー / シークレット | Schlüssel / Secret | chiave / segreto | Depends on context: API密钥 = API key; 访问密钥 = access key (clé d'accès, アクセスキー, Zugriffsschlüssel, chiave di accesso, 存取金鑰); 签名密钥 = signing secret (secret de signature, 署名シークレット, Signatur-Secret, segreto di firma) |
| 凭证 | credentials | identifiants | 憑證 | 認証情報 | Anmeldedaten | credenziali | Google Cloud wording in each language |
| 令牌 | token | jeton | 權杖 | トークン | Token | token | Access or session credential: 访问令牌 = access token (jeton d'accès, アクセストークン, Zugriffstoken, token di accesso, 存取權杖); 会话令牌 = session token |
| Token (usage) | token | jeton | Token | トークン | Token | token | Unit of model input and output. `de` plural Tokens; `it` invariable. `zh-TW` keeps `Token` as the source does |
| 输入 / 输出 Token | input / output tokens | jetons d'entrée / de sortie | 輸入 / 輸出 Token | 入力 / 出力トークン | Eingabe- / Ausgabetokens | token di input / output | |
| 缓存创建 / 缓存读取 | cache write / cache read | écriture du cache / lecture du cache | 快取寫入 / 快取讀取 | キャッシュ書き込み / キャッシュ読み取り | Cache-Schreiben / Cache-Lesen | scrittura cache / lettura cache | Matches Anthropic's "cache write" / "cache read" token types |
| 缓存命中率 | cache hit rate | taux de succès du cache | 快取命中率 | キャッシュヒット率 | Cache-Trefferquote | percentuale di hit della cache | |
| 缓存 | cache | cache | 快取 | キャッシュ | Cache | cache | |
| OAuth | OAuth | OAuth | OAuth | OAuth | OAuth | OAuth | Untranslated |
| 授权 | authorization / authorize | autorisation / autoriser | 授權 | 認可 / 認可する | Autorisierung / autorisieren | autorizzazione / autorizzare | OAuth flow |
| 授权链接 | authorization link | lien d'autorisation | 授權連結 | 認可リンク | Autorisierungslink | link di autorizzazione | |
| 授权码 | authorization code | code d'autorisation | 授權碼 | 認可コード | Autorisierungscode | codice di autorizzazione | |
| Setup Token | Setup Token | Setup Token | Setup Token | Setup Token | Setup Token | Setup Token | Claude Code credential name: untranslated |
| 平台 | platform | plateforme | 平台 | プラットフォーム | Plattform | piattaforma | Claude, Gemini, OpenAI… |
| 中转 | relay | relais | 中繼 | リレー | Relay | relay | The service itself or a third-party relay. `fr`: relais (invariable), not « relai ». 自定义中转 = custom relay |
| 上游 | upstream | amont | 上游 | アップストリーム | Upstream | upstream | `fr` as an adjective: le service amont, les erreurs en amont |
| 代理 | proxy | proxy | 代理 | プロキシ | Proxy | proxy | Outbound HTTP or SOCKS5 proxy. 代理设置 = proxy settings |
| 端点 | endpoint | point de terminaison | 端點 | エンドポイント | Endpunkt | endpoint | Azure and Google Cloud wording |
| 基础地址 / Base URL | base URL | URL de base | 基礎位址 | ベース URL | Basis-URL | URL di base | |
| 项目 | project | projet | 專案 | プロジェクト | Projekt | progetto | Google Cloud project |
| 区域 | region | région | 區域 | リージョン | Region | regione | Cloud region (AWS, Vertex). Not a screen area |
| 部署 / 部署名称 | deployment / deployment name | déploiement / nom du déploiement | 部署 / 部署名稱 | デプロイ / デプロイ名 | Bereitstellung / Bereitstellungsname | distribuzione / nome della distribuzione | Azure OpenAI deployment, Azure localized console wording |
| 模型 | model | modèle | 模型 | モデル | Modell | modello | |
| 模型映射 | model mapping | correspondance des modèles | 模型對應 | モデルマッピング | Modellzuordnung | mappatura dei modelli | Maps a requested model to an upstream model |
| 模型限制 | model restrictions | restrictions de modèles | 模型限制 | モデル制限 | Modellbeschränkungen | restrizioni sui modelli | Per-key list of allowed models |
| 白名单 / 白名单模式 | allowlist / allowlist mode | liste d'autorisation / mode liste d'autorisation | 白名單 / 白名單模式 | 許可リスト / 許可リストモード | Zulassungsliste / Zulassungslistenmodus | elenco consentiti / modalità elenco consentiti | Avoid whitelist |
| 黑名单 | blocklist | liste de blocage | 黑名單 | ブロックリスト | Sperrliste | elenco bloccati | Avoid blacklist |
| 分组 | group | groupe | 群組 | グループ | Gruppe | gruppo | Account group used for scheduling. 未分组 = ungrouped (sans groupe, 未分組, グループなし, ohne Gruppe, senza gruppo). `zh-TW` 群組, not 分組 |
| 调度 | scheduling / scheduler | planification / planificateur | 調度 / 調度器 | スケジューリング / スケジューラー | Scheduling / Scheduler | pianificazione / pianificatore | Choice of the upstream account for each request. One family per language: planification, planificateur, planifiable; Scheduling, Scheduler, für Scheduling verfügbar; pianificazione, pianificatore, pianificabile; スケジューリング, スケジューラー, スケジュール可能. `de`: not Planung (it suggests timed jobs, as in Aufgabenplanung). `zh-TW` 調度, not 排程 (排程 is for timed jobs) |
| 分组调度 | group scheduling | planification par groupe | 群組調度 | グループスケジューリング | Gruppen-Scheduling | pianificazione per gruppo | |
| 可调度 / 不可调度 | schedulable / not schedulable | planifiable / non planifiable | 可調度 / 不可調度 | スケジュール可能 / スケジュール不可 | für Scheduling verfügbar / vom Scheduling ausgeschlossen | pianificabile / non pianificabile | Account state: whether the scheduler may pick it. `de` short form in badges: verfügbar / ausgeschlossen |
| 停止调度 / 暂停调度 | stop scheduling / pause scheduling | arrêter la planification / suspendre la planification | 停止調度 / 暫停調度 | スケジューリングを停止 / スケジューリングを一時停止 | Scheduling beenden / Scheduling pausieren | interrompi / sospendi pianificazione | |
| 粘性会话 | sticky session | affinité de session | 黏性工作階段 | スティッキーセッション | Sitzungsbindung | sessione sticky | Binds a conversation to one account. `fr`: Azure wording, not « session collante » |
| 会话 | session | session | 工作階段 | セッション | Sitzung | sessione | Taiwan usage 工作階段. 当前会话 = current session |
| 专属 / 专属账号 | dedicated / dedicated account | dédié / compte dédié | 專屬 / 專屬帳戶 | 専用 / 専用アカウント | dediziert / dediziertes Konto | dedicato / account dedicato | Account bound to one API key, opposite of the shared pool |
| 共享 / 共享池 / 共享账号池 | shared / shared pool / shared account pool | partagé / pool partagé / pool de comptes partagés | 共用 / 共用池 / 共用帳戶池 | 共有 / 共有プール / 共有アカウントプール | gemeinsam / gemeinsamer Pool / gemeinsamer Kontopool | condiviso / pool condiviso / pool di account condivisi | `zh-TW` 共用, not 共享 |
| 绑定 / 解绑 | binding, bind / unbind | association, associer / dissocier | 綁定 / 解除綁定 | 紐付け / 紐付け解除 | Zuordnung, zuordnen / Zuordnung aufheben | associazione, associare / dissociare | Key-to-account or session-to-account link |
| 优先级 | priority | priorité | 優先順序 | 優先度 | Priorität | priorità | "数字越小优先级越高" = lower number, higher priority |
| 限流 / 限流中 | rate limit / rate limited | limite de débit / débit limité | 限流 / 限流中 | レート制限 / レート制限中 | Ratenlimit / Ratenlimit erreicht | limite di frequenza / frequenza limitata | Upstream 429. 速率限制 takes the same translation (`zh-TW` 速率限制) |
| 并发 / 并发限制 | concurrency / concurrency limit | simultanéité / limite de requêtes simultanées | 並行 / 並行限制 | 同時実行数 / 同時実行数の上限 | Gleichzeitigkeit / max. gleichzeitige Anfragen | simultaneità / limite di richieste simultanee | AWS Lambda wording. `fr`: never « concurrence » (false friend: it means competition). `zh-TW` 並行, not 並發 |
| 额度 / 配额 | quota | quota | 額度 / 配額 | クォータ | Kontingent | quota | Spending or usage allowance. 每日额度限制 = daily quota limit. 等待上游配额头 = waiting for upstream quota headers |
| 限额 / 费用限制 | limit / cost limit | limite / limite de coût | 限額 / 費用限制 | 上限 / コスト上限 | Limit / Kostenlimit | limite / limite di costo | 每日费用限制 = daily cost limit; 总费用限制 = total cost limit. `fr`: always « limite » for this family, never « plafond » |
| 周限 / 周费用限制 | weekly limit / weekly cost limit | limite hebdomadaire / limite de coût hebdomadaire | 週限額 / 每週費用限制 | 週間上限 / 週間コスト上限 | Wochenlimit / wöchentliches Kostenlimit | limite settimanale / limite di costo settimanale | |
| 窗口 / 时间窗口 | window / time window | fenêtre / fenêtre temporelle | 視窗 / 時間視窗 | 枠 / 時間枠 | Fenster / Zeitfenster | finestra / finestra temporale | Usage window. 窗口未激活 = window not started (fenêtre non démarrée, 視窗未開始, 枠未開始, Fenster nicht gestartet, finestra non avviata): a time window that has not begun, unrelated to key activation (激活) |
| 会话窗口 / 5小时窗口 | session window / 5-hour window | fenêtre de session / fenêtre de 5 h | 工作階段視窗 / 5 小時視窗 | セッション枠 / 5 時間枠 | Sitzungsfenster / 5-Stunden-Fenster | finestra di sessione / finestra di 5 ore | Claude usage windows |
| 冷却 | cooldown | délai de récupération | 冷卻 | クールダウン | Sperrzeit | cooldown | Temporary exclusion after an upstream error. 503 冷却秒数 = 503 cooldown (s) |
| 过载 | overloaded | surchargé | 過載 | 過負荷 | überlastet | sovraccarico | Upstream 529. 过载保护中 = overload protection active |
| 异常 / 临时异常 | error / temporary error | en erreur / erreur temporaire | 異常 / 暫時異常 | エラー / 一時的なエラー | Fehler / vorübergehender Fehler | errore / errore temporaneo | Account status. Never "abnormal" |
| 状态 | status | statut | 狀態 | ステータス | Status | stato | |
| 启用 / 禁用 | enable / disable; enabled / disabled | activer / désactiver; activé / désactivé | 啟用 / 停用 | 有効にする / 無効にする; 有効 / 無効 | aktivieren / deaktivieren; aktiviert / deaktiviert | abilita / disabilita; abilitato / disabilitato | On/off switches only. `zh-TW` 停用, not 禁用. Never use these words for 激活. `de`: enabled = aktiviert, not aktiv (aktiv is 活跃, active). `zh-TW`: a count of switched-on keys is 啟用中的 Key, not 開通 |
| 活跃 | active | actif | 活躍 | アクティブ | aktiv | attivo | State of something in use (an active account or key), distinct from 启用 (enabled: switched on) |
| 激活 / 未激活 | activation / not activated | activation / en attente d'activation | 開通 / 未開通 | アクティベーション / 未アクティベート | Aktivierung / noch nicht aktiviert | attivazione / in attesa di attivazione | API key activation on first use, distinct from 启用 (on/off switch) on the same screens. 激活模式 = activation mode (mode d'activation, 開通模式, アクティベーション方式, Aktivierungsmodus, modalità di attivazione); 首次使用后激活 = activated on first use (activation à la première utilisation, 首次使用後開通, 初回使用時にアクティベート, Aktivierung bei erster Nutzung, attivazione al primo utilizzo) |
| 过期 / 已过期 | expire / expired | expirer / expiré | 過期 / 已過期 | 期限切れ | ablaufen / abgelaufen | scadere / scaduto | |
| 到期时间 / 过期时间 | expiration date | date d'expiration | 到期時間 | 有効期限 | Ablaufdatum | data di scadenza | |
| 永不过期 | never expires | n'expire jamais | 永不過期 | 無期限 | kein Ablauf | nessuna scadenza | |
| 有效期 | validity period | durée de validité | 有效期 | 有効期間 | Gültigkeitsdauer | periodo di validità | |
| 续期 | renew / renewal | renouveler / renouvellement | 續期 | 延長 | verlängern / Verlängerung | rinnovare / rinnovo | Extends an expiration date. `ja` 延長, not 更新 |
| 刷新 | refresh | actualiser | 重新整理 | 更新 | aktualisieren | aggiorna | Reload data. Token refresh: 刷新令牌 = refresh the token (renouveler le jeton, トークンを更新, Token erneuern, rinnova il token, 重新整理權杖). `en`: a token is refreshed, never renewed (renew is 续期) |
| 重置 | reset | réinitialiser / réinitialisation | 重設 | リセット | zurücksetzen | reimposta | 重置时间 = reset time |
| 订阅 / 订阅类型 | subscription / subscription type | abonnement / type d'abonnement | 訂閱 / 訂閱類型 | サブスクリプション / サブスクリプションの種類 | Abonnement / Abonnementtyp | abbonamento / tipo di abbonamento | Claude Pro / Max subscription |
| 套餐 | plan | forfait | 方案 | プラン | Tarif | piano | Subscription tier (Pro, Max…) |
| 费用 / 成本 | cost | coût | 費用 / 成本 | コスト | Kosten | costo | `de` Kosten is plural only: "Kosten heute" |
| 计费 | billing | facturation | 計費 | 課金 | Abrechnung | fatturazione | |
| 余额 | balance | solde | 餘額 | 残高 | Guthaben | saldo | Remaining credit on an upstream account |
| 余额脚本 | balance script | script de solde | 餘額腳本 | 残高スクリプト | Guthabenskript | script del saldo | User script that queries an upstream balance |
| 额度卡 | quota card | carte de quota | 額度卡 | クォータカード | Kontingentkarte | carta quota | Prepaid card that adds quota to a key |
| 时间卡 | time card | carte de durée | 時間卡 | 期間カード | Zeitkarte | carta a tempo | Card that extends a key's validity. `ja`: not タイムカード (punch card) |
| 兑换 | redeem / redemption | échanger / échange | 兌換 | 引き換え | einlösen / Einlösung | riscattare / riscatto | Exchanging a card for quota or time: « échanger une carte ». 兑换成功 = card redeemed (carte échangée) |
| 核销 / 撤销核销 | card use / revoke card use | utilisation de la carte / annuler l'utilisation de la carte | 核銷 / 撤銷核銷 | カードの使用 / カード使用の取り消し | Karteneinlösung / Karteneinlösung widerrufen | utilizzo della carta / revoca dell'utilizzo della carta | Always qualified by « carte » in `fr` to keep it apart from 用量 (utilisation). 已核销 = used (carte utilisée, 使用済み as a status only, eingelöst, utilizzata) |
| 用量 / 使用量 / 使用 | usage | utilisation | 使用量 | 使用量 | Nutzung | utilizzo | Consumption of tokens, requests, cost. 使用统计 = usage statistics. Not 核销 (card use) |
| 统计 | statistics | statistiques | 統計 | 統計 | Statistiken | statistiche | Nav and short labels: stats, statistiques, 統計, Statistiken, statistiche |
| 趋势 | trend | tendance | 趨勢 | 推移 | Trend | andamento | Charts over time |
| 请求 | request | requête | 請求 | リクエスト | Anfrage | richiesta | 总请求数 = total requests |
| 请求详情 | request details | détails de la requête | 請求詳情 | リクエストの詳細 | Anfragedetails | dettagli della richiesta | |
| 使用记录 / 记录 | usage records / records | historique d'utilisation / enregistrements | 使用紀錄 / 紀錄 | 使用履歴 / 記録 | Nutzungsverlauf / Einträge | cronologia di utilizzo / record | `zh-TW` 紀錄 for the noun |
| 耗时 | duration | durée | 耗時 | 処理時間 | Dauer | durata | Request latency column |
| RPM / TPM | RPM / TPM | RPM / TPM | RPM / TPM | RPM / TPM | RPM / TPM | RPM / TPM | Requests / tokens per minute: untranslated |
| 客户端 | client | client | 用戶端 | クライアント | Client | client | Calling software (Claude Code, Gemini CLI…) |
| 客户端限制 | client restrictions | restrictions de client | 用戶端限制 | クライアント制限 | Client-Beschränkungen | restrizioni client | |
| 统一客户端标识 | unified client identifier | identifiant client unifié | 統一用戶端識別碼 | 統一クライアント ID | einheitliche Client-ID | identificatore client unificato | |
| 透传 | pass through | transmettre tel quel | 原樣轉送 | そのまま転送 | unverändert weiterleiten | inoltrare invariato | 留空则透传 = leave empty to pass through |
| 拦截预热请求 | block warm-up requests | bloquer les requêtes de préchauffage | 攔截預熱請求 | ウォームアップリクエストをブロック | Warm-up-Anfragen blockieren | blocca le richieste di warm-up | |
| 头部 / 请求头 | header / request header | en-tête / en-tête de requête | 標頭 / 請求標頭 | ヘッダー / リクエストヘッダー | Header / Anfrage-Header | header / header della richiesta | HTTP header. Not a page header (页面头部 = en-tête de page, ページヘッダー, Seitenkopf, intestazione) |
| 标签 | tag | étiquette | 標籤 | タグ | Tag | tag | Key or account tag. 标签页 = browser tab (onglet, タブ, Tab, scheda, 分頁) |
| 描述 / 备注 | description / note | description / note | 描述 / 備註 | 説明 / メモ | Beschreibung / Notiz | descrizione / nota | |
| 名称 | name | nom | 名稱 | 名前 | Name | nome | |
| 所有者 / 创建者 | owner / creator | propriétaire / créateur | 擁有者 / 建立者 | 所有者 / 作成者 | Besitzer / Ersteller | proprietario / creatore | |
| 用户 / 用户名 | user / username | utilisateur / nom d'utilisateur | 使用者 / 使用者名稱 | ユーザー / ユーザー名 | Benutzer / Benutzername | utente / nome utente | |
| 管理员 | administrator | administrateur | 管理員 | 管理者 | Administrator | amministratore | Short labels: admin, admin, 管理員, 管理者, Admin, admin |
| 密码 | password | mot de passe | 密碼 | パスワード | Passwort | password | |
| 登录 / 退出登录 | sign in / sign out | se connecter / se déconnecter | 登入 / 登出 | ログイン / ログアウト | Anmelden / Abmelden | accedi / esci | |
| 仪表板 | dashboard | tableau de bord | 儀表板 | ダッシュボード | Dashboard | dashboard | |
| 设置 | settings | paramètres | 設定 | 設定 | Einstellungen | impostazioni | Noun. As a verb (设置此…): définir, 設定する, festlegen, impostare |
| 教程 / 使用教程 | tutorial | tutoriel | 教學 | チュートリアル | Anleitung | tutorial | |
| 通知 / 渠道 | notification / channel | notification / canal | 通知 / 管道 | 通知 / チャネル | Benachrichtigung / Kanal | notifica / canale | Notification channel (Webhook, Telegram…) |
| Webhook | webhook | webhook | Webhook | Webhook | Webhook | webhook | Untranslated |
| 环境变量 | environment variable | variable d'environnement | 環境變數 | 環境変数 | Umgebungsvariable | variabile d'ambiente | |
| 终端 / 命令 | terminal / command | terminal / commande | 終端機 / 指令 | ターミナル / コマンド | Terminal / Befehl | terminale / comando | |
| 时区 / 系统时区 | time zone / system time zone | fuseau horaire / fuseau horaire du système | 時區 / 系統時區 | タイムゾーン / システムのタイムゾーン | Zeitzone / Systemzeitzone | fuso orario / fuso orario di sistema | |
| 主题 / 暗黑模式 / 跟随系统 | theme / dark mode / use system setting | thème / mode sombre / selon le système | 主題 / 深色模式 / 跟隨系統 | テーマ / ダークモード / システム設定に従う | Design / dunkler Modus / Systemstandard | tema / modalità scura / come da sistema | |
| 版本 | version | version | 版本 | バージョン | Version | versione | |
| 测试 | test | tester / test | 測試 | テスト | testen / Test | prova / test | 测试端点 = test endpoint |
| 提示词 | prompt | prompt | 提示詞 | プロンプト | Prompt | prompt | Text sent to the model in a test. Kept as « prompt » in `fr` and `it` (the term users know) |
| 错误 | error | erreur | 錯誤 | エラー | Fehler | errore | 未知错误 = unknown error |
| 重试 | retry | réessayer | 重試 | 再試行 | Erneut versuchen | riprova | |
| 超时 | timeout | délai d'expiration | 逾時 | タイムアウト | Zeitüberschreitung | timeout | |
| 日志 | log | journal | 日誌 | ログ | Protokoll | log | |
| 批量 | bulk | groupé | 批次 | 一括 | Mehrfach- | in blocco | 批量删除 = bulk delete (supprimer la sélection, 一括削除, Ausgewählte löschen, eliminazione in blocco, 批次刪除) |
| 创建 / 添加 | create / add | créer / ajouter | 建立 / 新增 | 作成 / 追加 | erstellen / hinzufügen | crea / aggiungi | Buttons |
| 编辑 / 修改 | edit | modifier | 編輯 / 修改 | 編集 | bearbeiten | modifica | |
| 删除 | delete | supprimer | 刪除 | 削除 | löschen | elimina | |
| 保存 | save | enregistrer | 儲存 | 保存 | speichern | salva | |
| 取消 / 确认 / 确定 | cancel / confirm / OK | annuler / confirmer / OK | 取消 / 確認 / 確定 | キャンセル / 確認 / OK | Abbrechen / Bestätigen / OK | annulla / conferma / OK | |
| 复制 / 已复制 | copy / copied | copier / copié | 複製 / 已複製 | コピー / コピーしました | kopieren / kopiert | copia / copiato | |
| 搜索 | search | rechercher | 搜尋 | 検索 | suchen | cerca | |
| 筛选 / 排序 | filter / sort | filtrer / trier | 篩選 / 排序 | 絞り込み / 並べ替え | filtern / sortieren | filtra / ordina | |
| 更多操作 | more actions | plus d'actions | 更多操作 | その他の操作 | weitere Aktionen | altre azioni | Tooltip of the "⋮" action menu button |
| 导出 | export | exporter | 匯出 | エクスポート | exportieren | esporta | |
| 加载中 / 加载失败 | loading / failed to load | chargement / échec du chargement | 載入中 / 載入失敗 | 読み込み中 / 読み込みに失敗しました | Wird geladen / Laden fehlgeschlagen | caricamento / caricamento non riuscito | Pattern for every "X失败" message: "Échec du chargement des comptes", "Konten konnten nicht geladen werden", "Impossibile caricare gli account", "アカウントの読み込みに失敗しました" |
| 语言加载失败 | failed to load the language | impossible de charger la langue | 語言載入失敗 | 言語の読み込みに失敗しました | Sprache konnte nicht geladen werden | impossibile caricare la lingua | Toast when a language switch fails; follows the 加载失败 pattern |
| 暂无数据 / 暂无记录 | no data / no records | aucune donnée / aucun enregistrement | 暫無資料 / 暫無紀錄 | データがありません / 記録がありません | Keine Daten / Keine Einträge | nessun dato / nessun record | |
| 可选 / 必填 | optional / required | facultatif / obligatoire | 選填 / 必填 | 任意 / 必須 | optional / erforderlich | facoltativo / obbligatorio | In labels: "(optional)", "(facultatif)", "（選填）", "（任意）", "(optional)", "(facoltativo)" |
| 无限制 / 0 表示无限制 | unlimited / 0 means unlimited | illimité / 0 = illimité | 無限制 / 0 表示無限制 | 無制限 / 0 で無制限 | unbegrenzt / 0 = unbegrenzt | illimitato / 0 = illimitato | |
| 今日 / 本月 / 总计 | today / this month / total | aujourd'hui / ce mois-ci / total | 今日 / 本月 / 總計 | 今日 / 今月 / 合計 | heute / dieser Monat / gesamt | oggi / questo mese / totale | |
| 最后使用 | last used | dernière utilisation | 最後使用 | 最終使用 | zuletzt verwendet | ultimo utilizzo | |

### Terms added after the zone translations

Collected from the translation of each screen. Where two screens had translated the same term
differently, the form below is the one to keep; the note says what it replaces.

| zh-CN | en | fr | zh-TW | ja | de | it | note |
|---|---|---|---|---|---|---|---|
| 渠道 (account, usage record) | channel | canal | 管道 | チャネル | Kanal | canale | The upstream channel an account or a request went through. Same word as the notification channel (通知 / 渠道) |
| 通知平台 / 平台 (notifications) | notification platform | plateforme de notification | 通知平台 | 通知先 | Plattform | piattaforma di notifica | `ja`: 通知先 on every notification screen |
| Token / 令牌 (`ja`) | | | | トークン | | | `ja` writes トークン, never `Token`, in running text and labels (机器人 Token = Telegram bot token: トークン). Named credentials keep the source's English name: Access Token, Refresh Token, Bearer Token, Session Token, ID Token, Setup Token |
| 中转 / 中转服务 | relay / relay service | relais / service de relais | 中繼 / 中繼服務 | リレー / リレーサービス | Relay / Relay-Dienst | relay / servizio di relay | See 中转 above: `fr` relais (invariable). The product name Claude Relay stays untranslated |
| 请求明细 | request details | détails des requêtes | 請求明細 | リクエスト詳細 | Anfragedetails | dettagli delle richieste | Name of the tab |
| 请求明细采集 | request detail capture | collecte des détails de requêtes | 請求明細擷取 | リクエスト詳細の収集 | Erfassung von Anfragedetails | raccolta dei dettagli delle richieste | Setting name, quoted as is on the request details screen: the label in settings and the quotes in requests must match (replaces `fr` « Collecte du détail des requêtes », `de` „Erfassung der Anfragedetails“, `it` «Raccolta dettagli richieste») |
| 采集 | capture | collecte | 擷取 | 収集 | Erfassung | raccolta | |
| 请求体 / 请求体预览 | request body / request body preview | corps de la requête / aperçu du corps de la requête | 請求本文 / 請求本文預覽 | リクエストボディ / リクエストボディのプレビュー | Anfrage-Body / Vorschau des Anfrage-Bodys | corpo della richiesta / anteprima del corpo della richiesta | Replaces `zh-TW` 請求內容, `ja` リクエスト本文 |
| 请求时间线 / 时间线 | request timeline | chronologie des requêtes | 請求時間軸 | リクエストのタイムライン | Anfrageverlauf | cronologia delle richieste | Replaces `ja` リクエスト履歴 |
| 保留 / 保留时间 | retention / retention period | conservation / durée de conservation | 保留 / 保留時間 | 保持 / 保持期間 | Aufbewahrung / Aufbewahrungsdauer | conservazione / periodo di conservazione | |
| 接口 (request records) | endpoint | point de terminaison | 端點 | エンドポイント | Endpunkt | endpoint | |
| 推理 | reasoning | raisonnement | 推理 | 推論 | Reasoning | ragionamento | |
| 倍率 / 服务倍率 | multiplier / service multiplier | coefficient / coefficient de service | 倍率 / 服務倍率 | 倍率 / サービス倍率 | Faktor / Dienstfaktor | moltiplicatore / moltiplicatore di servizio | Replaces `en` rate, `fr` multiplicateur, `de` Multiplikator. 基准服务 = reference service (service de référence, 基準服務, 基準サービス, Basisdienst, servizio di riferimento) |
| 计费 / 计费费用 | billed / billed cost | facturé / coût facturé | 計費 / 計費費用 | 課金 / 課金額 | abgerechnet / abgerechnete Kosten | fatturato / costo fatturato | 官方API (cost) = official API (API officielle, 官方API, 公式 API, offizielle API, API ufficiale) |
| 聚合 / 聚合模式 | aggregate / aggregate mode | agrégé / mode agrégé | 彙整 / 彙整模式 | 集計 / 集計モード | aggregiert / aggregierter Modus | aggregato / modalità aggregata | |
| 批量查询 | batch query | recherche groupée | 批次查詢 | 一括照会 | Sammelabfrage | ricerca multipla | |
| 组合卡 | combo card | carte combinée | 組合卡 | 組み合わせカード | Kombikarte | carta combinata | Replaces `ja` 複合カード |
| 卡号 | card number | n° de carte | 卡號 | カード番号 | Kartennummer | numero carta | |
| 已撤销 (card use) | revoked | annulée | 已撤銷 | 取り消し済み | widerrufen | revocata | State after 撤销核销 (see 核销 above) |
| 兑换上限 | redemption limits | limites d'échange | 兌換上限 | 引き換え上限 | Einlösungslimits | limiti di riscatto | |
| 额度窗口 | quota window | fenêtre de quota | 額度視窗 | クォータ枠 | Kontingentfenster | finestra di quota | |
| 周限 (window badge) | weekly | hebdo | 週限 | 週間 | Woche | settimana | Short badge. Replaces `en` week, `fr` semaine, `it` sett. |
| 滚动用量 | rolling usage | utilisation glissante | 滾動用量 | ローリング使用量 | rollierende Nutzung | utilizzo mobile | Replaces `zh-TW` 滾動使用量, `it` utilizzo progressivo |
| 定时测试 | scheduled test | test programmé | 定時測試 | 定期テスト | geplanter Test | test programmato | `fr` planifier and `it` pianificare belong to 调度: replaces test planifié, test pianificato |
| 不可路由 | not routable | non routable | 不可路由 | ルーティング不可 | nicht routbar | non instradabile | |
| 已封锁 / 封禁 | blocked / banned | bloqué / banni | 已封鎖 / 封禁 | ブロック済み / 停止 | gesperrt | bloccato | Account blocked or banned by the upstream |
| 临时暂停 | temporarily paused | pause temp. | 暫時暫停 | 一時停止中 | kurz pausiert | pausa temp. | Must differ from 暂停 (paused: suspendu, 停止中, pausiert, in pausa) |
| 内部冷却 | cooldown | délai de récupération | 內部冷卻 | クールダウン | Sperrzeit | cooldown | See 冷却 |
| 限流中 (status badge) | rate limited | débit limité | 限流中 | 制限中 | limitiert | limitato | Short form of 限流中 for status badges and lists (`common.accountStatus.rateLimited`), which must fit a 100 px column |
| 串行队列 / 排队 | serial queue / queue | file d'attente série / file d'attente | 序列佇列 / 排隊 | シリアルキュー / キュー | serielle Warteschlange / Warteschlange | coda seriale / coda | Replaces `fr` file série, `ja` 直列キュー |
| 预热请求 | warm-up requests | requêtes de préchauffage | 預熱請求 | ウォームアップリクエスト | Warm-up-Anfragen | richieste di warm-up | |
| 小快速模型 | small fast model | modèle petit et rapide | 小型快速模型 | 小型高速モデル | kleines schnelles Modell | modello piccolo e veloce | |
| 追加 / 覆盖 / 删除 (mode) | append / replace / delete | ajout / remplacement / suppression | 追加 / 覆蓋 / 刪除 | 追加 / 上書き / 削除 | anhängen / ersetzen / löschen | aggiungi / sostituisci / elimina | |
| 客户端标识 | client identifier | identifiant client | 用戶端識別碼 | クライアント ID | Client-ID | identificatore client | |
| 验证码 | verification code | code de vérification | 驗證碼 | 確認コード | Bestätigungscode | codice di verifica | |
| 快捷设置 / 快速配置 | presets / quick setup | préréglages / configuration rapide | 快捷設定 / 快速設定 | プリセット / クイック設定 | Vorlagen / Schnellkonfiguration | preimpostazioni / configurazione rapida | `zh-TW` keeps the two apart (快捷設定 for presets) |
| 模糊 / 精确 (search) | fuzzy / exact | approximative / exacte | 模糊 / 精確 | あいまい / 完全一致 | unscharf / exakt | approssimata / esatta | |
| 提取器 / extractor | extractor | extractor | 擷取器 / extractor | extractor | Extractor | extractor | The `extractor` object of a balance script: written like code in every language. `zh-TW` follows the source (擷取器 where it writes 提取器). Replaces `fr` extracteur, `ja` エクストラクター |
| 模板变量 | template variables | variables de modèle | 範本變數 | テンプレート変数 | Vorlagenvariablen | variabili di template | `it`: template, not modello, which reads as the AI model (使用示例模板 = usa template di esempio) |
| 签名验证 | signature verification | vérification de signature | 簽章驗證 | 署名検証 | Signaturprüfung | verifica della firma | 签名密钥: see 密钥 (`zh-TW` 簽章金鑰) |
| 设备密钥 (Bark) | device key | clé d'appareil | 裝置金鑰 | デバイスキー | Geräteschlüssel | chiave del dispositivo | |
| 时效性 / 紧急 (Bark) | time-sensitive / critical | sensible au facteur temps / critique | 時效性 / 緊急 | タイムセンシティブ / 重大 | zeitkritisch / kritisch | sensibile al tempo / critico | |
| 会话污染 | stale session | session obsolète | 工作階段汙染 | 古いセッション | veraltete Sitzung | sessione obsoleta | |
| Payload 规则 / 字段路径 | payload rules / field path | règles de payload / chemin du champ | Payload 規則 / 欄位路徑 | Payload ルール / フィールドのパス | Payload-Regeln / Feldpfad | regole payload / percorso del campo | |
| 不修改 (batch edit) | unchanged | inchangé | 不修改 | 変更しない | unverändert | invariato | |
| 重置日 / 重置时间 | reset day / reset time | jour / heure de réinitialisation | 重設日 / 重設時間 | リセット曜日 / リセット時刻 | Rücksetztag / Rücksetzzeit | giorno / ora di reimpostazione | |
| 所属账号 (column) | account | compte | 所屬帳戶 | アカウント | Konto | account | |
| 彻底删除 / 恢复 | delete permanently / restore | supprimer définitivement / restaurer | 徹底刪除 / 恢復 | 完全に削除 / 復元 | endgültig löschen / wiederherstellen | elimina definitivamente / ripristina | Deleted API keys |
| 已删除 | deleted | supprimée | 已刪除 | 削除済み | gelöscht | eliminata | API key (feminine in `fr` and `it`) |
| 刚刚 | just now | à l'instant | 剛剛 | たった今 | gerade eben | poco fa | |
| 管理后台 | admin | administration | 管理後台 | 管理画面 | Verwaltung | amministrazione | Subtitle of the header and of the admin login |
| 显示名称 | display name | nom affiché | 顯示名稱 | 表示名 | Anzeigename | nome visualizzato | |
| 角色 | role | rôle | 角色 | ロール | Rolle | ruolo | User role (user / admin) |
| 邮箱 | email | e-mail | 電子郵件 | メールアドレス | E-Mail | email | |
| 加入时间 | member since | membre depuis | 加入時間 | 登録日 | Mitglied seit | membro dal | |
| 概览 (tab) | overview | vue d'ensemble | 總覽 | 概要 | Übersicht | panoramica | |
| 重新生成 | regenerate | régénérer | 重新產生 | 再生成 | neu generieren | rigenerare | |
| 剪贴板 | clipboard | presse-papiers | 剪貼簿 | クリップボード | Zwischenablage | appunti | |
| N/A | N/A | N/D | 無 | なし | k. A. | N/D | Missing value |
| 运行时间 | uptime | disponibilité | 執行時間 | 稼働時間 | Laufzeit | tempo di attività | `zh-TW` 執行, not 運行 or 運作 |
| 低余额 | low balance | solde faible | 低餘額 | 残高不足 | geringes Guthaben | saldo basso | |
| 占比 / 累计 | share / cumulative | part / cumul | 占比 / 累計 | 割合 / 累計 | Anteil / kumuliert | quota / cumulativo | `zh-TW` 占比, not 佔比 |
| 按天 / 按小时 | by day / by hour | par jour / par heure | 按日 / 按小時 | 日別 / 時間別 | täglich / stündlich | per giorno / per ora | |
| 自动刷新 / 实时 | auto refresh / real-time | actualisation auto / en temps réel | 自動重新整理 / 即時 | 自動更新 / リアルタイム | Auto-Aktualisierung / Echtzeit | aggiornamento auto / in tempo reale | |
| 历史数据 | historical data | données historiques | 歷史資料 | 履歴データ | Verlaufsdaten | dati storici | |
| 插件 (VS Code) | extension | extension | 外掛 | 拡張機能 | Erweiterung | estensione | |
| 包管理器 | package manager | gestionnaire de paquets | 套件管理員 | パッケージマネージャー | Paketmanager | gestore di pacchetti | |
| 执行策略 (PowerShell) | execution policy | stratégie d'exécution | 執行原則 | 実行ポリシー | Ausführungsrichtlinie | criteri di esecuzione | |
| 配置文件 | configuration file | fichier de configuration | 設定檔 | 設定ファイル | Konfigurationsdatei | file di configurazione | |
| 账号池 | account pool | pool de comptes | 帳戶池 | アカウントプール | Kontopool | pool di account | |
| 权限 / 服务权限 | permissions / service permissions | autorisations / autorisations de service | 權限 / 服務權限 | 権限 / サービス権限 | Berechtigungen / Dienstberechtigungen | permessi / permessi dei servizi | `it`: permessi, not autorizzazioni, which is 授权 (OAuth authorization) |
| 时间 (record column) | time | date et heure | 時間 | 日時 | Zeit | data e ora | Column showing the date and time of a usage record or request; `fr` « Date et heure inconnues » for 未知时间. The hourly axis of a trend chart stays `fr` « Heure » |
| 个 (API keys) | | | | 個 | | | `ja` counter for API keys: 個; accounts and records keep 件 |

## Tone and style

### Register

| Language | Register | Example |
|---|---|---|
| `fr` | Vouvoiement in messages, neutral and direct ("Saisissez le nom"). Buttons and menu items in the infinitive (Enregistrer, Supprimer, Ajouter) | Voulez-vous supprimer ce compte ? |
| `de` | `Sie`, formal and neutral; infinitive for buttons ("Speichern"), full sentences with `Sie` in messages | Möchten Sie dieses Konto löschen? |
| `it` | `Lei` form or an impersonal construction in messages ("Inserire il nome", "Vuole eliminare…"), never `tu`; buttons use the short form of Italian consoles (Salva, Elimina, Aggiungi) | Eliminare questo account? |
| `ja` | です・ます in messages and descriptions; labels and buttons are noun phrases (保存, 削除, アカウント名) | このアカウントを削除しますか？ |
| `zh-TW` | Taiwan usage and vocabulary, neutral; 您 in messages where the source uses 您 or 你 | 確定要刪除此帳戶嗎？ |
| `en` | Plain, direct, second person | Delete this account? |

### Capitalization and punctuation

- **Sentence case** for `en`, `fr`, `de`, `it` labels, titles, buttons and column headers: "Daily
  cost limit", "Limite de coût quotidienne", "Limite di costo giornaliero". German nouns keep their
  capital letter as grammar requires: "Tägliches Kostenlimit".
- **No trailing period** on buttons, labels, titles, column headers, placeholders or tooltips that
  are a single phrase. Full sentences in messages and help text end with a period.
- **French typography:** a non-breaking space (U+00A0, typed as the character, never `&nbsp;`)
  before `:` `;` `?` `!` and inside « guillemets ».
- **Quotes:** `fr` « », `de` „ “, `it` « », `ja` and `zh-TW` 「」, `en` “ ”.
- **Chinese and Japanese punctuation:** full-width （），：；？！。、 in `ja`. `zh-TW` punctuation
  follows the `zh-CN` source: half-width `:` and `( )` stay where the source has them (« 費用 (美元) »).
- **Spacing between CJK and Latin:** `ja` puts a half-width space between Japanese and Latin words
  or numbers (API キー, 5 時間), and no space inside katakana compounds (サービスアカウント,
  リクエストヘッダー), as in the AWS Japanese console. `zh-TW` follows the spacing of the `zh-CN`
  source string.
- **Ellipsis:** keep the source's form (`...`) when the source ends a placeholder or a progress
  message with it.

### Taiwan vocabulary (`zh-TW`)

`zh-TW` is not a character conversion of `zh-CN`. Use Taiwan terms:

| zh-CN | zh-TW | zh-CN | zh-TW |
|---|---|---|---|
| 账户 / 账号 | 帳戶 | 服务器 | 伺服器 |
| 设置 | 設定 | 数据 | 資料 |
| 默认 | 預設 | 文件 (file) | 檔案 |
| 信息 | 資訊 / 訊息 | 网络 | 網路 |
| 链接 | 連結 | 添加 | 新增 |
| 创建 | 建立 | 保存 | 儲存 |
| 获取 | 取得 | 加载 | 載入 |
| 搜索 | 搜尋 | 支持 | 支援 |
| 用户 | 使用者 | 客户端 | 用戶端 |
| 查看 | 檢視 | 导出 / 导入 | 匯出 / 匯入 |
| 批量 | 批次 | 字符 | 字元 |
| 窗口 | 視窗 | 项目 | 專案 |
| 刷新 | 重新整理 | 重置 | 重設 |
| 禁用 | 停用 | 可选 | 選填 |
| 缓存 | 快取 | 脚本 | 腳本 |
| 运行 | 執行 | 调用 | 呼叫 |
| 界面 | 介面 | 菜单 | 選單 |
| 屏幕 | 螢幕 | 优化 | 最佳化 |
| 会话 | 工作階段 | 并发 | 並行 |
| 分组 | 群組 | 优先级 | 優先順序 |
| 超时 | 逾時 | 登录 | 登入 |
| 视频 | 影片 | 质量 | 品質 |

### Numbers, dates, units and money

- Format numbers, dates and times with vue-i18n `n()` and `d()` and the named formats in
  `formats.js` (`decimal`, `percent`, `currency`; `short`, `long`, `time`). Never build a date or
  a number by string concatenation; never hard-code a decimal separator.
- Costs are in US dollars in every language: use the `currency` format (narrow `$` sign). Do not
  convert to euros or yen and do not write "USD" in the translation.
- The compact counts produced by the existing helpers (`1.2K`, `3.45M`, `1.20B`) stay as they are in
  every language.
- Units in translated text: `en` 5h, 30 min, 7 days (labels) or 5 hours (sentences); `fr` 5 h,
  30 min, 7 j; `de` 5 Std., 30 Min., 7 Tage; `it` 5 h, 30 min, 7 g; `ja` 5 時間, 30 分, 7 日;
  `zh-TW` follows the source (5小时 = 5小時). `fr` and `de` put a non-breaking space between the
  number and the unit, and before `%`; `en`, `it`, `ja` write `50%`.
- Write numbers as placeholders (`{count}`), not in words, so that `n()` and plural rules apply.

## Translator rules

0. **The glossary prevails over the translation memory (PR #424).** When they disagree, follow the
   glossary. Disagreements found so far:
   - `en`: the memory writes `API Key` in title case; the glossary uses `API key` (sentence case).
   - `en`: the memory translates 异常 as `Abnormal` / `Account Anomaly`; the glossary uses `error`.
   - `en`: the memory uses Title Case for labels (`Daily Quota Limit`); the glossary uses sentence
     case.
   - `zh-TW`: the memory writes 並發, 分組, 共享, 重置, 調度 / 排程 (mixed), 會話, 窗口 / 視窗
     (mixed), 帳號 / 帳戶 (mixed), 設置 / 設定 (mixed), 啓動 / 啟用 for 激活, 映射, 優先級 / 優先順序 (mixed),
     獲取, 用戶端 / 客戶端 (mixed); the glossary uses 並行, 群組, 共用, 重設, 調度, 工作階段, 視窗,
     帳戶, 設定, 開通 (激活), 對應, 優先順序, 取得, 用戶端.
   - `zh-TW`: the memory writes 輸入權杖 / 輸出權杖 for 输入令牌 / 输出令牌 (usage counts); the
     glossary keeps `Token` for usage counts and 權杖 only for access or session tokens.
1. **Never translate or rename a placeholder.** `{name}`, `{count}`, `{time}` stay exactly as in the
   source; move them freely to fit the grammar of the target language.
2. **Keep the plural structure.** A source value with `|` (`no keys | one key | {count} keys`) keeps
   the same number of branches in every language. `ja`, `zh-CN` and `zh-TW` usually use the same text
   in each branch; do not drop branches.
3. **No HTML in values.** Markup belongs to the template (`<i18n-t>` slots). If a sentence needs a
   link or bold text, the key uses a named slot; translate around the slot name, do not add tags.
4. **No literal `@`, `{`, `}` or `|`** in a value unless escaped the vue-i18n way (`{'@'}`); they
   are message syntax.
5. **Keep messages short.** Labels must fit the same space as the Chinese, which is very compact.
   German runs about 30% longer than English: prefer the short word (Konto, not Benutzerkonto;
   Limit, not Begrenzungswert), drop articles in labels, and use the compound noun rather than a
   phrase. French and Italian: drop articles in column headers ("Coût du jour", not "Le coût du
   jour").
6. **One concept, one term.** Use the glossary term even where the source varies (账户 / 账号). Do
   not introduce synonyms for variety.
7. **Same key, same translation.** Reuse `common.*` keys for generic actions (save, cancel, delete)
   rather than translating them again in a zone.
8. **Do not translate what the user types or copies**: commands, environment variables, header
   names, model IDs, JSON samples, URLs.
9. **Gender and agreement.** When a placeholder stands for a noun, phrase the sentence so the
   agreement does not depend on it ("Compte {name} supprimé" rather than "{name} a été supprimé(e)").
10. **When in doubt**, translate from the Chinese source and use the English only to check the
    meaning; flag the key in your report rather than guessing a new term, and propose an addition
    to this glossary.
