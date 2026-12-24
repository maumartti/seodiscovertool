<?php
declare(strict_types=1);
require __DIR__.'/../src/domain-report.php';
require __DIR__.'/../src/local-leads.php';
function check(bool $condition,string $name):void{if(!$condition){fwrite(STDERR,"FAIL: ".$name."\n");exit(1);}}
check(normalizeDomain('https://www.Example.com/path')==='example.com','domain normalization');
check(normalizeDomain('127.0.0.1')===null,'reject IP');
check(normalizeDomain('https://user@example.com')===null,'reject credentials');
check(normalizeDomain('https://example.com:8080')===null,'reject port');
check(normalizeDomain('abc')===null,'reject non-domain');
$overview=domainSection('overview',['items'=>[['metrics'=>['organic'=>['etv'=>123.4,'count'=>10,'pos_1'=>2]]]]]);
check($overview['organic']['etv']===123.4&&$overview['organic']['pos_1']===2&&$overview['paid']['etv']===null,'overview mapping and missing data');
$history=domainSection('history',['items'=>[
    ['year'=>2026,'month'=>4,'metrics'=>['organic'=>['etv'=>150.2]]],
    ['year'=>2026,'month'=>1,'metrics'=>['organic'=>['etv'=>100]]],
    ['year'=>2026,'month'=>3,'metrics'=>['organic'=>[]]],
    ['year'=>2026,'month'=>2,'metrics'=>['organic'=>['etv'=>0]]],
    ['year'=>2026,'month'=>13,'metrics'=>['organic'=>['etv'=>999]]],
]],3);
check(count($history['items'])===3&&$history['items'][0]['month']===2&&$history['items'][0]['traffic']===0.0&&$history['items'][1]['traffic']===null&&$history['items'][2]['traffic']===150.2,'history order, missing value, zero, and cap');
$keywords=domainSection('keywords',['items'=>[['keyword_data'=>['keyword'=>'test','keyword_info'=>['search_volume'=>100]],'ranked_serp_element'=>['serp_item'=>['rank_group'=>2]]]]]);
check($keywords['items'][0]['keyword']==='test'&&$keywords['items'][0]['position']===2,'keyword mapping');
$fixture=['total_count'=>125,'items'=>array_fill(0,60,['url_from'=>'https://example.net','dofollow'=>true])];
check(count(domainSection('backlinks',$fixture,5)['items'])===5,'backlink preview size');
$full=domainSection('backlinks',$fixture,50);
check(count($full['items'])===50&&$full['total']===125,'backlink page size and total');
$summary=domainSection('summary',['rank'=>22,'info'=>['target_spam_score'=>7]]);
check($summary['rank']===22&&$summary['target_spam_score']===7&&$summary['backlinks']===null,'summary mapping');
$rows=localMapRows([['type'=>'maps_search','title'=>'Test Dental','place_id'=>'1','phone'=>'+12025550123','url'=>'https://test-dental.example/'],['type'=>'maps_search','title'=>'Duplicate','place_id'=>'1'],['type'=>'maps_search','title'=>'Social','url'=>'https://instagram.com/testdental/'],['type'=>'maps_search','title'=>'No site']],2,fn($u)=>'signed');
check(count($rows['items'])===2&&$rows['available_count']===3&&$rows['items'][0]['maps_place_id']==='1','Maps result cap, deduplication and place ID');
check($rows['items'][0]['contact_token']==='signed'&&!isset($rows['items'][0]['rank'])&&$rows['items'][1]['profile_only']&&$rows['items'][1]['contact_token']===null,'Maps-only result and public profile');
$found=contactExtract('<a href="mailto:info@dental.example">Email</a><a href="https://www.instagram.com/dental/?utm=x">IG</a><a href="https://facebook.com/sharer.php?u=test">Share</a><script>internal@hidden.example</script>');
check($found['emails']===['info@dental.example']&&$found['socials']===['Instagram'=>'https://www.instagram.com/dental/'],'public email and socials, no share or script');
check(contactUrl('http://127.0.0.1/')===null&&contactUrl('http://user@public.example/')===null&&contactUrl('http://public.example:8080/')===null,'reject unsafe URLs');
check(!contactPublicIP('127.0.0.1')&&!contactPublicIP('10.0.0.1')&&!contactPublicIP('100.64.0.1')&&!contactPublicIP('169.254.169.254')&&contactPublicIP('8.8.8.8'),'public IP only');
check(contactPages('https://dental.example/', '<a href="/contact">Contact</a><a href="https://other.example/contact">Other</a>')===['https://dental.example/contact'],'same-site contact links');
echo "PASS: backend report fixtures\n";
