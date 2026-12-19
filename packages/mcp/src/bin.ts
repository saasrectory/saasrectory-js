#!/usr/bin/env node
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { VERSION, createServer } from './server.js';

// stdout carries the protocol and nothing else; everything for people goes to stderr.
const apiKey = process.env.SAASRECTORY_API_KEY?.trim() || undefined;
serveStdio(() => createServer({ apiKey, ...(process.env.SAASRECTORY_API_URL && { baseUrl: process.env.SAASRECTORY_API_URL }) }), { onerror: (e) => console.error(`saasrectory-mcp: ${e.message}`) });
console.error(`saasrectory-mcp ${VERSION} on stdio. ${apiKey ? 'API key set: read and write tools.' : 'No SAASRECTORY_API_KEY: read-only tools.'}`);
