import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRecoveryCallback,validateRecoveryPasswords,validateRecoveryCode,requestRecoveryCode,verifyRecoveryCode} from '../src/auth-recovery.js';
test('recovery keeps legacy callback support and requires a verified token',()=>{
 assert.deepEqual(parseRecoveryCallback('#type=recovery&access_token=abc.def.ghi'),{token:'abc.def.ghi'});
 assert.equal(parseRecoveryCallback('#type=signup&access_token=abc.def.ghi'),null);
 assert.ok(parseRecoveryCallback('#type=recovery&access_token=no').error);
});
test('new password client only requires a nonempty matching value',()=>{
 assert.equal(validateRecoveryPasswords('1','1'),'1');
 assert.throws(()=>validateRecoveryPasswords('',''),/請輸入/);
 assert.throws(()=>validateRecoveryPasswords('1','2'),/不一致/);
});
test('recovery OTP sends correct API type, preserves leading zero, and returns only access token',async()=>{
 const calls=[];
 const rest=async(path,options)=>{calls.push([path,options]);return {access_token:'verified-token',refresh_token:'unused'}};
 await requestRecoveryCode(rest,'example@example.com','https://lab-google.github.io/Xtank/');
 assert.deepEqual(calls[0],['/auth/v1/recover?redirect_to=https%3A%2F%2Flab-google.github.io%2FXtank%2F',{body:{email:'example@example.com'}}]);
 assert.equal(await verifyRecoveryCode(rest,'example@example.com','012345'),'verified-token');
 assert.deepEqual(calls[1],['/auth/v1/verify',{body:{email:'example@example.com',token:'012345',type:'recovery'}}]);
});
test('malformed or rejected OTP cannot obtain a token',async()=>{
 let called=false;
 await assert.rejects(verifyRecoveryCode(async()=>{called=true},'example@example.com','12345'),/6 位/);
 assert.equal(called,false);
 await assert.rejects(verifyRecoveryCode(async()=>({}),'example@example.com','012345'),/未取得/);
 await assert.rejects(verifyRecoveryCode(async()=>{throw Error('expired')},'example@example.com','012345'),/expired/);
 assert.equal(validateRecoveryCode('000001'),'000001');
});
