import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { N } from '@/theme';
import { api, attempt, say, useMe } from '@/store';
import { Btn, Field, H1, P, Screen, T, Top, Stepper } from '@/ui';
export default function Withdraw() {
  const me = useMe(), { balance } = useLocalSearchParams<{ balance: string }>(), max = Number(balance) || 0, [amount, setAmount] = useState(max), [bank, setBank] = useState(''), [num, setNum] = useState(''), [name, setName] = useState(me.name);
  const go = () => attempt(async () => { await api('/fixer/withdrawals', 'POST', { amount, bank, accountNumber: num, accountName: name }); say(`${N(amount)} is on its way to ${bank}.`); router.back(); });
  return <Screen top={<Top t="Withdraw to bank" />} foot={<Btn t={amount > max ? `You have ${N(max)}` : `Withdraw ${N(amount)}`} off={amount > max || amount < 1000 || bank.trim().length < 2 || num.length !== 10 || name.trim().length < 2} on={go} style={{ flex: 1 }} />}><H1>How much?</H1><View style={{ gap: 8 }}><Stepper value={amount} set={setAmount} min={1000} label="amount" /><P s={15}>You have {N(max)}. The least you can withdraw is ₦1,000.</P></View><Field label="Bank" value={bank} onChangeText={setBank} placeholder="GTBank" autoCapitalize="words" maxLength={60} /><Field label="Account number" value={num} onChangeText={(v) => setNum(v.replace(/\D/g, '').slice(0, 10))} placeholder="10 digits" keyboardType="number-pad" /><Field label="Name on the account" value={name} onChangeText={setName} autoCapitalize="words" maxLength={80} /><T w={400} s={14}>Check the details. Money sent to the wrong account may not come back.</T></Screen>;
}
