import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./tests',testMatch:'**/*.spec.ts',workers:2,use:{baseURL:'http://127.0.0.1:4186',browserName:'chromium',launchOptions:process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:undefined},webServer:{command:'npm start',url:'http://127.0.0.1:4186',reuseExistingServer:false}});
