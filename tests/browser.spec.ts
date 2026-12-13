import {test, expect} from '@playwright/test';
const A='A — early draft', B='B — newest draft';
for(const mode of ['naive','protected'])for(const order of ['normal','reverse'])test(mode+' / '+order+' after real reload',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/');
 if(mode==='protected')await page.getByLabel('Server rejects stale versions').check();
 if(order==='normal')await page.getByLabel('A first, then B').check();
 await page.getByRole('button',{name:'Queue both saves'}).click();
 const server=page.getByTestId('server-draft'), ui=page.getByTestId('browser-draft');
 await expect(ui).toHaveText(B);
 const release=page.getByRole('button',{name:'Release next write'});
 await release.click();await expect(server).toHaveText(order==='normal'?A:B);
 await release.click();const dirty=mode==='naive'&&order==='reverse';
 await expect(server).toHaveText(dirty?A:B);await expect(ui).toHaveText(B);
 if(mode==='protected'&&order==='reverse')await expect(page.getByText('Rejected',{exact:true})).toBeVisible();
 await Promise.all([page.waitForNavigation(),page.getByRole('button',{name:'Reload from server'}).click()]);
 await expect(ui).toHaveText(dirty?A:B);await expect(page.getByRole('heading',{name:'Reloaded from server'})).toBeVisible();
 expect(errors).toEqual([]);
});
test('320px reflow and keyboard controls', async ({page})=>{
 await page.setViewportSize({width:320,height:780});await page.goto('/');
 await expect(page.getByRole('button',{name:'Queue both saves'})).toBeEnabled();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
 await page.keyboard.press('Tab');await expect(page.getByLabel('UI ignores stale responses')).toBeFocused();
 await page.keyboard.press('ArrowDown');await expect(page.getByLabel('Server rejects stale versions')).toBeChecked();
});
