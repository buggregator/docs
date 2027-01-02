import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import {defineConfig} from 'vitepress'
import {generateLlms, llmsPlugin} from './llms'
import {TypesenseSearchPlugin} from 'vitepress-plugin-typesense'
import {indexToTypesense} from './typesense-indexer.mts'

const themeDir = dirname(fileURLToPath(import.meta.url)) + '/theme'

// Internal: for indexing at build time (Docker hostname)
const typesenseHost = process.env.TYPESENSE_HOST || 'localhost'
const typesensePort = process.env.TYPESENSE_PORT || '8108'
const typesenseProtocol = process.env.TYPESENSE_PROTOCOL || 'http'
const typesenseAdminKey = process.env.TYPESENSE_API_KEY || 'buggregator-dev-key'

// Public: for browser search (accessible from user's browser)
const typesensePublicHost = process.env.TYPESENSE_PUBLIC_HOST || typesenseHost
const typesensePublicPort = process.env.TYPESENSE_PUBLIC_PORT || typesensePort
const typesensePublicProtocol = process.env.TYPESENSE_PUBLIC_PROTOCOL || typesenseProtocol
const typesenseSearchKey = process.env.TYPESENSE_SEARCH_KEY || typesenseAdminKey
const typesenseCollection = process.env.TYPESENSE_COLLECTION || 'buggregator_docs'
const docsHostname = process.env.DOCS_HOSTNAME || 'https://docs.buggregator.dev'
const typesenseIndexingEnabled = process.env.TYPESENSE_INDEXING !== 'false'

const siteUrl = 'https://docs.buggregator.dev'
const gaId = 'G-T3KSNEP67B'

// Short page description for search results: frontmatter `description`, else the
// start of `llms_description` cut at a word boundary (max 155 characters).
function pageDescription(fm: Record<string, any>, fallback: string): string {
    if (fm.description) return String(fm.description)
    if (!fm.llms_description) return fallback
    const text = String(fm.llms_description).trim()
    if (text.length <= 155) return text
    const cut = text.slice(0, 154)
    return cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,;:.]+$/, '') + '…'
}

// The picture a chat shows for a link to the page: public/og/<page>.jpg, else the common one.
// Drawn in the site repository, see contributing/docs.md.
function sharePicture(relativePath: string): string {
    const file = `og/${relativePath.replace(/\.md$/, '')}.jpg`
    return `${siteUrl}/${existsSync(join(themeDir, '../../public', file)) ? file : 'og/common.jpg'}`
}

// https://vitepress.dev/reference/site-config
export default defineConfig({
    ignoreDeadLinks: true,
    title: "Buggregator docs",
    description: "Buggregator docs",
    sitemap: {hostname: siteUrl},
    head: [
        ['script', {async: '', src: `https://www.googletagmanager.com/gtag/js?id=${gaId}`}],
        ['script', {}, `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${gaId}');`],
    ],
    transformPageData(pageData) {
        pageData.description = pageDescription(pageData.frontmatter, pageData.description)
    },
    transformHead({pageData}) {
        const path = pageData.relativePath.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '.html')
        const url = `${siteUrl}/${path}`
        const title = pageData.title || 'Buggregator docs'
        const picture = sharePicture(pageData.relativePath)
        return [
            ['link', {rel: 'canonical', href: url}],
            ['link', {rel: 'alternate', type: 'text/markdown', href: '/' + pageData.relativePath}],
            ['meta', {property: 'og:type', content: 'website'}],
            ['meta', {property: 'og:title', content: title}],
            ['meta', {property: 'og:description', content: pageData.description}],
            ['meta', {property: 'og:url', content: url}],
            ['meta', {property: 'og:image', content: picture}],
            ['meta', {property: 'og:image:type', content: 'image/jpeg'}],
            ['meta', {property: 'og:image:width', content: '1200'}],
            ['meta', {property: 'og:image:height', content: '630'}],
            ['meta', {property: 'og:image:alt', content: title}],
            ['meta', {name: 'twitter:card', content: 'summary_large_image'}],
            ['meta', {name: 'twitter:image', content: picture}],
            ['meta', {name: 'twitter:image:alt', content: title}],
        ]
    },
    vite: {
        define: {
            'process.env': {},
        },
        plugins: [
            llmsPlugin(),
            TypesenseSearchPlugin({
                typesenseCollectionName: typesenseCollection,
                typesenseServerConfig: {
                    apiKey: typesenseSearchKey,
                    nodes: [{
                        host: typesensePublicHost,
                        port: typesensePublicPort,
                        protocol: typesensePublicProtocol,
                    }],
                },
                // Indexing disabled — we use our custom indexer (typesense-indexer.mts)
                // that also indexes code blocks and stores HTML excerpts.
                indexing: {
                    enabled: false,
                    failBuildOnDocumentIndexingError: false,
                },
            }),
            // Override the plugin's Search.vue with our custom DocSearch component
            {
                name: 'custom-search-override',
                config() {
                    return {
                        resolve: {
                            alias: {
                                './VPNavBarSearch.vue': join(themeDir, 'DocSearch.vue'),
                                './VPNavBarSearchButton.vue': join(themeDir, 'EmptySearch.vue'),
                            },
                        },
                    }
                },
            },
        ],
    },
    buildEnd: async (config) => {
        await generateLlms(config)
        try {
            await indexToTypesense(config, typesenseCollection, {
                enabled: typesenseIndexingEnabled,
                hostname: docsHostname,
                typesenseServerConfig: {
                    apiKey: typesenseAdminKey,
                    nodes: [{
                        host: typesenseHost,
                        port: typesensePort,
                        protocol: typesenseProtocol,
                    }],
                },
            })
        } catch (e) {
            console.warn('⚠️ [Typesense] Indexing failed (non-fatal):', (e as Error).message)
        }
    },
    themeConfig: {
        nav: [
            {text: 'Docs', link: '/'},
            {text: 'buggregator.dev', link: 'https://buggregator.dev'},
        ],

        sidebar: [
            {
                text: 'What is Buggregator?',
                link: '/',
            },
            {
                text: 'Getting Started',
                link: '/getting-started',
            },
            {
                text: 'How It Works',
                link: '/architecture',
            },
            {
                text: 'Install the Binary',
                link: '/install',
            },
            {
                text: 'Set Up with an AI Agent',
                link: '/agent-setup',
            },
            {
                text: 'For LLM',
                link: '/llm',
            },

            {
                text: 'Guides',
                items: [
                    {text: 'Laravel Sail', link: '/guides/laravel-sail'},
                    {text: 'Symfony', link: '/guides/symfony'},
                    {text: 'Django and Python', link: '/guides/django'},
                    {text: 'Node.js', link: '/guides/node'},
                    {text: 'Vue, Nuxt, Next.js', link: '/guides/frontend'},
                    {text: 'Spring Boot', link: '/guides/spring-boot'},
                    {text: 'Windows and WSL', link: '/guides/windows'},
                    {text: 'Use in CI', link: '/guides/ci'},
                    {text: 'End-to-End Testing', link: '/guides/testing'},
                    {text: 'Reverse proxy (nginx, Traefik)', link: '/guides/reverse-proxy'},
                    {text: 'Keycloak SSO in Compose', link: '/guides/keycloak-sso'},
                    {text: 'n8n and webhooks', link: '/guides/n8n'},
                ]
            },
            {
                text: 'What to Do with Plugins',
                items: [
                    {text: 'All Tasks', link: '/plugins/'},
                    {text: 'Instructions for AI Agents', link: '/plugins/for-agents'},
                    {text: 'Commands by Language', link: '/plugins/languages'},
                    {text: 'Webhooks of Any Service', link: '/plugins/webhooks'},
                    {text: 'Result of a Background Job', link: '/plugins/job-result'},
                    {text: 'Report of an AI Agent', link: '/plugins/agent-report'},
                    {text: 'Security Scanners', link: '/plugins/security-scanners'},
                    {text: 'Test Coverage', link: '/plugins/coverage'},
                    {text: 'k6 Load Test', link: '/plugins/load-test'},
                    {text: 'Telegram Bot', link: '/plugins/telegram'},
                    {text: 'Computed Answer', link: '/plugins/computed-answer'},
                    {text: 'Protocol of a Device', link: '/plugins/device-protocol'},
                ]
            },
            {
                text: 'Trap',
                items: [
                    {
                        text: 'What is Trap?',
                        link: '/trap/what-is-trap',
                    },
                    {
                        text: 'Getting Started',
                        link: '/trap/getting-started',
                    },
                    {
                        text: 'Commands',
                        link: '/trap/commands',
                    },
                    {
                        text: 'Usage',
                        link: '/trap/usage',
                    }
                ]
            },

            {
                text: 'Integrations',
                items: [
                    {text: 'XHProf Profiler', link: '/config/xhprof'},
                    {text: 'Sentry', link: '/config/sentry'},
                    {text: 'Sentry Profiles', link: '/config/sentry-profiles'},
                    {text: 'Request Timeline', link: '/config/request-timeline'},
                    {text: 'Queue Jobs', link: '/config/queues'},
                    {text: 'OpenTelemetry', link: '/config/opentelemetry'},
                    {text: 'Traces', link: '/config/traces'},
                    {text: 'Cron Monitoring', link: '/config/crons'},
                    {text: 'CSP Reports', link: '/config/csp'},
                    {text: 'SMTP Server', link: '/config/smtp'},
                    {text: 'SMS Gateway', link: '/config/sms'},
                    {text: 'Broadcast Events', link: '/config/broadcast'},
                    {text: 'HTTP Dumps', link: '/config/http-dumps'},
                    {text: 'HTML Pages', link: '/config/html'},
                    {text: 'Plugins (Lua)', link: '/config/plugins'},
                    {text: 'Plugins with a Port', link: '/config/plugin-ports'},
                    {text: 'Test and Linter Reports', link: '/config/test-reports'},
                    {text: 'HTTP Proxy', link: '/config/http-proxy'},
                    {text: 'LLM Inspector', link: '/config/llm-inspector'},
                    {text: 'MCP Debugger', link: '/config/mcp-debugger'},
                    {text: 'MQTT', link: '/config/mqtt'},
                    {text: 'Mock Server', link: '/config/mock-server'},
                    {text: 'Mock Popular Services', link: '/config/mock-services'},
                    {text: 'Mock Templates', link: '/config/mock-templates'},
                    {text: 'SMTP Mock Rules', link: '/config/smtp-mock-rules'},
                    {text: 'Monolog', link: '/config/monolog'},
                    {text: 'Logs Screen', link: '/config/logs'},
                    {text: 'VarDumper', link: '/config/var-dumper'},
                    {text: 'Ray', link: '/config/ray'},
                    {text: 'Inspector', link: '/config/inspector'},
                    {text: 'Xdebug Proxy', link: '/config/xdebug'},
                    {text: 'Xdebug Trace', link: '/config/xdebug-trace'},
                    {text: 'JetBrains IDE Plugin', link: '/config/phpstorm-plugin'},
                ]
            },

            {
                text: 'Configuration',
                items: [
                    {text: 'Server', link: '/config/server'},
                    {text: 'Database', link: '/config/database'},
                    {text: 'Projects', link: '/config/projects'},
                    {text: 'Looks: Classic, Calm, Desk', link: '/config/looks'},
                    {text: 'Menu Layout', link: '/config/navigation'},
                    {text: 'Feed Filters', link: '/config/feed-filters'},
                    {text: 'Sticky Events', link: '/config/sticky-events'},
                    {text: 'Replace Key', link: '/config/replace-key'},
                    {text: 'API Reference', link: '/api'},
                    {text: 'Webhooks', link: '/config/webhooks'},
                    {text: 'Security and Data', link: '/security'},
                    {text: 'Single Sign On (SSO)', link: '/config/sso'},
                    {text: 'MCP (AI Assistants)', link: '/config/mcp'},
                    {text: 'Installable App (PWA)', link: '/config/pwa'},
                    {text: 'Helm Chart', link: '/config/helm-chart'},
                    {text: 'Metrics', link: '/config/metrics'},
                ]
            },

            {
                text: 'Cookbook',
                items: [
                    {text: 'Dev environment using docker', link: '/cookbook/docker-install'},
                    {text: 'Manual installation', link: '/cookbook/manual-install'},
                ]
            },

            {
                text: 'Contributing',
                items: [
                    {
                        text: 'Getting Started',
                        link: '/contributing',
                    },
                    {
                        text: 'Server',
                        link: '/contributing/server',
                    },
                    {
                        text: 'Frontend',
                        link: '/contributing/frontend',
                    },
                    {
                        text: 'Documentation',
                        link: '/contributing/docs',
                    },
                ]
            },
        ],

        socialLinks: [
            {icon: 'github', link: 'https://github.com/buggregator/server'},
            {icon: 'discord', link: 'https://discord.gg/vDsCD3EKUB'},
            {icon: 'twitter', link: 'https://twitter.com/buggregator'},
        ]
    }
})
