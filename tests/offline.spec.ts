
import {test, expect} from '@playwright/test';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
test('offline file: no requests and deliberate state loss or survival',async({page})=>{
 const requests:string[]=[];const errors:string[]=[];
 page.on('request',req=>{if(/^https?:/.test(req.url()))requests.push(req.url());});
 page.on('pageerror',err=>errors.push(err.message));
 await page.goto(pathToFileURL(resolve('draft-race-check-preview.html')).href);
 await expect(page.getByText('Offline simulation', {exact:false})).toBeVisible();
 for(const protect of [false,true]){
   if(protect){await page.getByRole('button',{name:'Reset'}).click();await page.getByLabel('Server rejects stale versions').check();}
   await page.getByRole('button',{name:'Queue both saves'}).click();
   await page.getByRole('button',{name:'Release next write'}).click();
   await page.getByRole('button',{name:'Release next write'}).click();
   await expect(page.getByTestId('browser-draft')).toHaveText('B — newest draft');
   const expected=protect?'B — newest draft':'A — early draft';
   await expect(page.getByTestId('server-draft')).toHaveText(expected);
   await Promise.all([page.waitForNavigation(),page.getByRole('button',{name:'Reload from server'}).click()]);
   await expect(page.getByTestId('browser-draft')).toHaveText(expected);
 }
 expect(requests).toEqual([]);expect(errors).toEqual([]);
});
