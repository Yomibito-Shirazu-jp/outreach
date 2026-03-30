'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Bot, MapPin, Mail, Loader2, Link2 } from 'lucide-react';

type CompanyInfo = {
  corporate_number: string;
  name: string;
  name_kana: string;
  address: string;
  prefecture: string;
  city: string;
  business_summary: string;
  website_url: string;
  employee_count: string;
  capital: string;
};

export default function Home() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CompanyInfo[]>([]);
  const [loading, setLoading] = useState(false);
  
  // Agent Enrichment State
  const [selectedCompany, setSelectedCompany] = useState<CompanyInfo | null>(null);
  const [agentLoading, setAgentLoading] = useState(false);
  const [enrichmentData, setEnrichmentData] = useState<Record<string, string> | null>(null);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailSuccess, setEmailSuccess] = useState('');
  
  // Email Template State
  const [emailSubject, setEmailSubject] = useState('貴社事業に関するお問い合わせ');
  const [emailBody, setEmailBody] = useState('ご担当者様\n\nお世話になっております。\n貴社のWEBサイトを拝見し、ご連絡いたしました。\n\n詳細につきましては、改めてご連絡いたします。\nよろしくお願いいたします。');
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query) return;

    setLoading(true);
    setEnrichmentData(null);
    setSelectedCompany(null);

    // Search gbizinfo table with a simple ILIKE filter
    const { data, error } = await supabase
      .from('gbizinfo')
      .select('corporate_number, name, name_kana, address, prefecture, city, business_summary, website_url, employee_count, capital')
      .or(`name.ilike.%${query}%,address.ilike.%${query}%,business_summary.ilike.%${query}%`)
      .limit(10);

    if (error) {
      console.error('Supabase search error:', error);
      alert('Error searching database: ' + error.message);
    } else {
      setResults(data as CompanyInfo[]);
    }
    setLoading(false);
  };

  const handleRunAgent = async (company: CompanyInfo) => {
    setSelectedCompany(company);
    setAgentLoading(true);
    setEnrichmentData(null);
    setEmailSuccess('');
    setEmailBody(`${company.name}\nご担当者様\n\nお世話になっております。\n貴社のWEBサイトを拝見し、ご連絡いたしました。\n\n詳細につきましては、改めてご連絡いたします。\nよろしくお願いいたします。`);

    try {
      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: company.name, address: company.address }),
      });
      const data = await res.json();
      setEnrichmentData(data);
    } catch (e) {
      console.error(e);
      alert('Error running agent.');
    } finally {
      setAgentLoading(false);
    }
  };

  const handleSendEmail = async () => {
    if (!enrichmentData?.email) return;
    setIsSendingEmail(true);
    setEmailSuccess('');
    
    try {
      const res = await fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: enrichmentData.email,
          subject: emailSubject,
          text: emailBody
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setEmailSuccess('メールを送信しました！');
      } else {
        alert('メール送信に失敗しました: ' + (data.error || '不明なエラー'));
      }
    } catch (e) {
      console.error(e);
      alert('メール送信エラーが発生しました。');
    } finally {
      setIsSendingEmail(false);
    }
  };

  return (
    <main className="min-h-screen p-4 md:p-8 bg-zinc-50 dark:bg-zinc-950">
      <div className="max-w-[72rem] mx-auto space-y-8">
        
        {/* Header */}
        <div className="flex items-center gap-3 border-b pb-6">
          <div className="bg-primary text-primary-foreground p-3 rounded-xl shadow-lg">
            <Bot size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Gbiz Automation Agent</h1>
            <p className="text-zinc-500 text-sm">法人検索 → サイト解析 → メール送付までをシンプル完結</p>
          </div>
        </div>

        {/* Search Bar */}
        <Card className="shadow-sm border-zinc-200 bg-white">
          <CardHeader className="py-4">
            <CardTitle className="text-sm flex flex-row items-center gap-2">
              <MapPin className="h-4 w-4" /> 法人情報を検索
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSearch} className="flex gap-2">
              <Input
                placeholder="企業名や所在地、事業内容で検索する..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="flex-1 bg-white text-md border-zinc-300"
              />
              <Button type="submit" disabled={loading} size="lg">
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                検索
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Results layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          
          {/* Left Column: Search Results */}
          <div className="space-y-4">
            <h2 className="text-md font-semibold text-zinc-600 px-1">
              ターゲット候補 ({results.length}件)
            </h2>
            
            <div className="flex flex-col gap-3">
              {results.length > 0 ? results.map((company) => (
                <Card 
                  key={company.corporate_number} 
                  className={`cursor-pointer transition-all hover:border-black/30 border-zinc-200 relative overflow-hidden group ${selectedCompany?.corporate_number === company.corporate_number ? 'border-zinc-800 ring-1 ring-zinc-800 bg-zinc-50' : 'bg-white'}`}
                  onClick={() => setSelectedCompany(company)}
                >
                  <CardHeader className="p-4 pb-2">
                    <CardTitle className="text-md font-bold text-zinc-800">{company.name}</CardTitle>
                    <CardDescription className="text-xs truncate text-zinc-500">{company.address}</CardDescription>
                  </CardHeader>
                  <CardContent className="p-4 pt-1 flex items-end justify-between">
                    <div className="flex flex-wrap gap-2 mt-2">
                        <Badge variant="outline" className="text-xs font-normal border-zinc-300 text-zinc-600">{company.city || company.prefecture || '地域不明'}</Badge>
                        {company.capital && <Badge variant="secondary" className="text-xs font-normal bg-zinc-100 text-zinc-700">資本金: {company.capital}</Badge>}
                    </div>
                    <div>
                      <Button
                        size="sm"
                        variant={selectedCompany?.corporate_number === company.corporate_number ? "default" : "outline"}
                        className={selectedCompany?.corporate_number === company.corporate_number ? "" : "bg-white"}
                        onClick={(e) => { e.stopPropagation(); handleRunAgent(company); }}
                        disabled={agentLoading && selectedCompany?.corporate_number === company.corporate_number}
                      >
                        {agentLoading && selectedCompany?.corporate_number === company.corporate_number ? (
                          <Loader2 className="h-4 w-4 animate-spin"/>
                        ) : (
                          <Bot className="h-4 w-4" />
                        )}
                        <span className="ml-2">調査する</span>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )) : (
                <div className="text-sm text-zinc-500 bg-zinc-50 py-12 px-6 rounded-lg border border-dashed border-zinc-200 text-center">
                  データはありません。<br/>検索してください。
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Agent Details */}
          <div className="lg:sticky lg:top-8 gap-4 flex flex-col">
            <h2 className="text-md font-semibold text-zinc-600 px-1">
              エージェント分析 & 連絡
            </h2>
            
            <Card className="shadow-md border-zinc-200 overflow-hidden bg-white">
              {!selectedCompany ? (
                  <div className="text-sm text-zinc-400 p-8 text-center h-[28rem] flex flex-col items-center justify-center gap-4">
                    <div className="h-16 w-16 bg-zinc-100 rounded-full flex items-center justify-center text-zinc-300 mb-2">
                       <Bot size={32} />
                    </div>
                    左側のリストから「調査する」ボタンを<br/>押してサイト解析をスタートしてください
                  </div>
              ) : (
                <>
                  <CardHeader className="bg-zinc-50 border-b border-zinc-100 p-5">
                    <CardTitle className="text-lg text-zinc-800">{selectedCompany.name}</CardTitle>
                    <CardDescription className="text-sm text-zinc-500">{selectedCompany.address}</CardDescription>
                  </CardHeader>
                  
                  <CardContent className="p-0">
                    {agentLoading ? (
                      <div className="py-24 flex flex-col items-center justify-center gap-4 text-zinc-600">
                        <Loader2 className="h-8 w-8 animate-spin text-primary" />
                        <p className="text-sm font-medium animate-pulse text-zinc-500">Google Maps と公式サイトを解析中...</p>
                      </div>
                    ) : enrichmentData ? (
                      <div className="divide-y divide-zinc-100 animation-fade-in">
                        {/* Enrichment details */}
                        <div className="p-5 space-y-4">
                            <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-widest">解析サマリー</h3>
                            
                            {enrichmentData.summary && (
                              <p className="text-sm text-zinc-700 leading-relaxed font-medium bg-blue-50/50 p-3 rounded-md border border-blue-100/50">
                                {enrichmentData.summary}
                              </p>
                            )}
                            
                            <dl className="grid grid-cols-[100px_1fr] text-sm gap-y-3 pt-2">
                              <dt className="font-medium text-zinc-500">Webサイト</dt>
                              <dd className="text-zinc-800">
                                {enrichmentData.websiteUrl ? (
                                  <a href={enrichmentData.websiteUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline inline-flex items-center gap-1 font-medium">
                                    {new URL(enrichmentData.websiteUrl).hostname} <Link2 size={12}/>
                                  </a>
                                ) : '不明'}
                              </dd>
                              
                              <dt className="font-medium text-zinc-500">電話番号</dt>
                              <dd className="text-zinc-800 font-mono">{enrichmentData.phoneNumber || '不明'}</dd>

                              <dt className="font-medium text-zinc-500 pt-1">メール</dt>
                              <dd className="pt-1 select-all">
                                {enrichmentData.email ? (
                                  <span className="inline-flex items-center rounded-md bg-green-50 px-2 py-1 text-sm font-bold text-green-700 ring-1 ring-inset ring-green-600/20">
                                    {enrichmentData.email}
                                  </span>
                                ) : (
                                  <span className="text-zinc-400">取得できませんでした</span>
                                )}
                              </dd>
                              
                              <dt className="font-medium text-zinc-500 pt-1">フォームURL</dt>
                              <dd className="pt-1">
                                {enrichmentData.contactFormUrl ? (
                                  <a href={enrichmentData.contactFormUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline inline-flex items-center gap-1 font-medium">
                                    問い合わせフォームを開く <Link2 size={12}/>
                                  </a>
                                ) : (
                                  <span className="text-zinc-400">不明</span>
                                )}
                              </dd>
                            </dl>
                        </div>

                        {/* Action Area */}
                        {enrichmentData.email && (
                          <div className="px-5 pt-3 pb-0 space-y-3 animation-fade-in border-t border-zinc-100">
                             <div className="space-y-1">
                               <label className="text-xs font-bold text-zinc-500">件名 (Subject)</label>
                               <Input 
                                 value={emailSubject}
                                 onChange={(e) => setEmailSubject(e.target.value)}
                                 className="h-8 text-sm"
                               />
                             </div>
                             <div className="space-y-1">
                               <label className="text-xs font-bold text-zinc-500">本文 (Body)</label>
                               <textarea 
                                 value={emailBody}
                                 onChange={(e) => setEmailBody(e.target.value)}
                                 className="w-full min-h-[120px] p-3 text-sm border border-zinc-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                               />
                             </div>
                          </div>
                        )}
                        <div className="p-5 bg-zinc-50 space-y-3 flex flex-col justify-end">
                            {emailSuccess && (
                              <div className="bg-green-100 text-green-800 text-sm p-3 rounded-md mb-2 font-medium border border-green-200 text-center animate-in fade-in">
                                {emailSuccess}
                              </div>
                            )}
                            <div className="grid grid-cols-2 gap-2">
                              <Button 
                                variant="outline"
                                className="w-full shadow-sm font-bold h-12 text-md transition-all active:scale-95 bg-white border-zinc-300" 
                                disabled={!enrichmentData.email}
                                onClick={() => {
                                  if(enrichmentData.email) {
                                    const subject = encodeURIComponent(emailSubject);
                                    const body = encodeURIComponent(emailBody);
                                    window.location.href = `mailto:${enrichmentData.email}?subject=${subject}&body=${body}`;
                                  }
                                }}
                              >
                                <Mail className="mr-2 h-4 w-4" />
                                メールアプリ
                              </Button>
                              <Button 
                                className="w-full shadow-sm font-bold h-12 text-md transition-all active:scale-95 bg-blue-600 hover:bg-blue-700 text-white" 
                                disabled={!enrichmentData.email || isSendingEmail}
                                onClick={handleSendEmail}
                              >
                                {isSendingEmail ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Mail className="mr-2 h-4 w-4" />}
                                直接送信する
                              </Button>
                            </div>
                            <p className="text-xs text-center text-zinc-400 leading-tight">
                              アドレスがない場合は、上の「問い合わせフォーム」を手動で開いて送信してください。
                            </p>
                        </div>
                      </div>
                    ) : (
                      <div className="text-sm text-zinc-400 p-8 text-center h-[28rem] flex items-center justify-center">
                        左側のリストから対象を選んでください
                      </div>
                    )}
                  </CardContent>
                </>
              )}
            </Card>
          </div>
          
        </div>
      </div>
    </main>
  );
}
