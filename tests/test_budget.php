<?php
declare(strict_types=1);
$temp=sys_get_temp_dir().'/seo-budget-test-'.bin2hex(random_bytes(8));mkdir($temp,0700);
define('SEO_CONFIG',$temp);define('SEO_STATE',$temp);
register_shutdown_function(function()use($temp){foreach(glob($temp.'/*')?:[] as $file)@unlink($file);@rmdir($temp);});
require __DIR__.'/../src/budget.php';
function checkBudget(bool $test,string $name):void{if(!$test){fwrite(STDERR,"FAIL: ".$name."\n");exit(1);}}
checkBudget(parseDailyBudget(false)===0.50,'default');
checkBudget(parseDailyBudget("2.00\n")===2.0,'configured');
checkBudget(parseDailyBudget('0')===0.0,'disabled');
checkBudget(parseDailyBudget('invalid')===0.0,'invalid configuration');
checkBudget(parseDailyBudget('51')===0.0,'upper bound');
checkBudget(settledBetaCharge(0.05,0.0132,true)===0.0132,'confirmed cost');
checkBudget(settledBetaCharge(0.05,0.0,false)===0.05,'error retains reserve');
checkBudget(settledBetaCharge(0.05,null,true)===0.05,'unknown cost retains reserve');
checkBudget(settledBetaCharge(0.05,0.07,false)===0.07,'higher actual cost');
checkBudget(providerReportedCost(-1)===null&&providerReportedCost('0.002')===0.002,'validate billed cost');
file_put_contents($temp.'/beta.daily-budget','2.00');
$cfg=budgetPolicy();
checkBudget($cfg['daily']===2.0&&$cfg['monthly']===62.0,'initial server caps');
checkBudget(updateBudgetPolicy(['daily'=>0.5,'monthly'=>1.0,'paused'=>false]),'save owner policy');
checkBudget(!updateBudgetPolicy(['daily'=>3,'monthly'=>1,'paused'=>false]),'cannot exceed server ceiling');
checkBudget(!updateBudgetPolicy(['daily'=>-1,'monthly'=>1,'paused'=>false]),'negative budget rejected');
checkBudget(!updateBudgetPolicy(['daily'=>0.5,'monthly'=>1,'paused'=>'false']),'invalid pause rejected');
checkBudget(saveLedger($temp.'/budget-2026-12-01.json',0.4),'write historical ledger');
checkBudget(saveLedger($temp.'/budget-2026-12-02.json',0.2),'write today ledger');
checkBudget(saveLedger($temp.'/budget-2026-11-30.json',2.0),'prior month not counted');
$state=budgetStatus('2026-12-02');
checkBudget(abs($state['today']-0.2)<1e-9&&abs($state['month']-0.6)<1e-9,'monthly and daily accounting');
checkBudget(budgetCanReserve($state,0.3)&&!budgetCanReserve($state,0.31),'daily reservation boundary');
checkBudget(updateBudgetPolicy(['daily'=>1,'monthly'=>0.7,'paused'=>false]),'reduce monthly limit');
$state=budgetStatus('2026-12-02');
checkBudget(budgetCanReserve($state,.1)&&!budgetCanReserve($state,.11),'monthly reservation boundary');
checkBudget(updateBudgetPolicy(['daily'=>1,'monthly'=>2,'paused'=>true]),'pause');
checkBudget(!budgetCanReserve(budgetStatus('2026-12-02'),.01),'pause rejects new data');
$lock=budgetLock($temp,0);
checkBudget(is_resource($lock)&&budgetLock($temp,0)===false,'bounded concurrent lock');
flock($lock,LOCK_UN);fclose($lock);
file_put_contents($temp.'/budget-2026-12-02.json','{"reserved":-1}');
$invalid=false;try{budgetStatus('2026-12-02');}catch(RuntimeException $e){$invalid=true;}
checkBudget($invalid,'invalid ledger fails closed');
file_put_contents($temp.'/budget-policy.json','broken');
$invalid=false;try{budgetPolicy();}catch(RuntimeException $e){$invalid=true;}
checkBudget($invalid,'invalid policy fails closed');
echo "PASS: daily/monthly budget, private policy, bounded concurrency and charge settlement\n";
