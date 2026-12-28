// 選路得到的支援會改變機甲戰。
import test from 'node:test';
import assert from 'node:assert/strict';
import { MECH_CONFIGS } from '../lastline/script.js';
import { applyEscortSupport, escortSupport } from '../lastline/campaign-support.mjs';

test('選擇繞道獲得的額外支援會改變機甲戰，舊檢查點不繼承後來的選擇',()=>{
  const ledger={roster:true,plasma:true,winch:true};
  const plan=k=>applyEscortSupport(MECH_CONFIGS[k],escortSupport(ledger));
  assert.deepEqual(escortSupport(ledger,{}),{});
  assert(plan(4).waves[2].repair>MECH_CONFIGS[4].waves[2].repair);
  assert.equal(plan(5).waves[0].reinforce.length,1);
  assert.equal(plan(7).waves[0].intercept.list.length,1);
  assert.equal(plan(7).waves[1].operation.points[0].seconds,25);
  assert.equal(MECH_CONFIGS[7].waves[0].intercept.list.length,2);
});
