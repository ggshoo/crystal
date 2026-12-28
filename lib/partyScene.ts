/**
 * Crystal: the two party squares, drawn (2026-12-21, Becky's redesign).
 *
 * Market Square is the Vrijthof in Maastricht: gabled houses, the basilica
 * and the red tower, over big round cobbles. Village Green is snowy, under
 * Fort Sint Pieter flying a grape flag. Everything is drawn in its own units:
 * a phone picture is 390 wide, and wider screens just get more of it.
 * No CSS filters here, because the phone's svg drawing can't do them.
 */
import type { Booth } from "@/lib/party";

/** The Vrijthof in Maastricht, 390 wide, standing on y=236. */
const VRIJTHOF = `<rect x="-8" y="186" width="34" height="48" fill="#C98A6B" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M-8 186v-6h6.12v-7h6.12v-7h9.520000000000001v7h6.12v7h6.12v6z" fill="#C98A6B" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="-2" y="192" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="6.5" y="192" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="15" y="192" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="-2" y="209" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="6.5" y="209" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="15" y="209" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="26" y="196" width="30" height="38" fill="#E8D5B5" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M26 196L41 178L56 196z" fill="#5B4A66" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="33.5" y="202" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="43.5" y="202" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="33.5" y="219" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="43.5" y="219" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="56" y="184" width="32" height="50" fill="#A9685A" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M56 184v-6h5.76v-7h5.76v-7h8.96v7h5.76v7h5.76v6z" fill="#A9685A" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="61.5" y="190" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="69.5" y="190" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="77.5" y="190" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="61.5" y="207" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="69.5" y="207" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="77.5" y="207" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="88" y="198" width="30" height="36" fill="#DCC3A0" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M88 198L103 180L118 198z" fill="#5B4A66" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="95.5" y="204" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="105.5" y="204" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="95.5" y="221" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="105.5" y="221" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="200" y="204" width="18" height="30" fill="#C98A6B" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M200 204L209 186L218 204z" fill="#5B4A66" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="203.5" y="210" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="209.5" y="210" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="120" y="190" width="82" height="44" fill="#D8BE93" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="118" y="172" width="26" height="62" fill="#E0C79D" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M116 172l15 -22l15 22z" fill="#5B6B7E" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="124" y="182" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="133" y="182" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="176" y="172" width="26" height="62" fill="#E0C79D" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M174 172l15 -22l15 22z" fill="#5B6B7E" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="182" y="182" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="191" y="182" width="5" height="8" rx="1.5" fill="#FFD86B"/><path d="M144 190l16 -12l16 12z" fill="#D8BE93" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M154 234v-14a6 6 0 0 1 12 0v14z" fill="#5A4338" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="157.5" y="196" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="238" y="196" width="50" height="38" fill="#D8BE93" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M236 196l8 -14h38l8 14z" fill="#5B6B7E" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="214" y="172" width="27" height="62" fill="#B5443A" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="218" y="156" width="19" height="17" fill="#C2544A" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M216 156l11.5 -14l11.5 14z" fill="#5B6B7E" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="219" y="180" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="230" y="180" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="225" y="160" width="5" height="9" rx="1.5" fill="#FFD86B"/><rect x="219" y="204" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="230" y="204" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="252" y="206" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="266" y="206" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="290" y="192" width="32" height="42" fill="#E8D5B5" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M290 192v-6h5.76v-7h5.76v-7h8.96v7h5.76v7h5.76v6z" fill="#E8D5B5" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="295.5" y="198" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="303.5" y="198" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="311.5" y="198" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="295.5" y="215" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="303.5" y="215" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="311.5" y="215" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="322" y="182" width="32" height="52" fill="#B9776A" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M322 182L338 164L354 182z" fill="#5B4A66" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="327.5" y="188" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="335.5" y="188" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="343.5" y="188" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="327.5" y="205" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="335.5" y="205" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="343.5" y="205" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="354" y="194" width="44" height="40" fill="#DCC3A0" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M354 194v-6h7.92v-7h7.92v-7h12.32v7h7.92v7h7.92v6z" fill="#DCC3A0" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="362.5" y="200" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="373.5" y="200" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="384.5" y="200" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="362.5" y="217" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="373.5" y="217" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="384.5" y="217" width="5" height="8" rx="1.5" fill="#FFD86B"/>`;

/** More gabled houses for wide screens, 256 wide, standing on y=236. */
const HOUSES = `<rect x="-8" y="186" width="34" height="48" fill="#C98A6B" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M-8 186v-6h6.12v-7h6.12v-7h9.520000000000001v7h6.12v7h6.12v6z" fill="#C98A6B" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="-2" y="192" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="6.5" y="192" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="15" y="192" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="-2" y="209" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="6.5" y="209" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="15" y="209" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="26" y="196" width="30" height="38" fill="#E8D5B5" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M26 196L41 178L56 196z" fill="#5B4A66" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="33.5" y="202" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="43.5" y="202" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="33.5" y="219" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="43.5" y="219" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="56" y="184" width="32" height="50" fill="#A9685A" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M56 184v-6h5.76v-7h5.76v-7h8.96v7h5.76v7h5.76v6z" fill="#A9685A" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="61.5" y="190" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="69.5" y="190" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="77.5" y="190" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="61.5" y="207" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="69.5" y="207" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="77.5" y="207" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="88" y="198" width="30" height="36" fill="#DCC3A0" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M88 198L103 180L118 198z" fill="#5B4A66" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="95.5" y="204" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="105.5" y="204" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="95.5" y="221" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="105.5" y="221" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="118" y="188" width="34" height="46" fill="#B9776A" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M118 188v-6h6.12v-7h6.12v-7h9.520000000000001v7h6.12v7h6.12v6z" fill="#B9776A" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="124" y="194" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="132.5" y="194" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="141" y="194" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="124" y="211" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="132.5" y="211" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="141" y="211" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="152" y="194" width="30" height="40" fill="#E8D5B5" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M152 194L167 176L182 194z" fill="#5B4A66" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="159.5" y="200" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="169.5" y="200" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="159.5" y="217" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="169.5" y="217" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="182" y="182" width="32" height="52" fill="#C98A6B" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M182 182v-6h5.76v-7h5.76v-7h8.96v7h5.76v7h5.76v6z" fill="#C98A6B" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="187.5" y="188" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="195.5" y="188" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="203.5" y="188" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="187.5" y="205" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="195.5" y="205" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="203.5" y="205" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="214" y="196" width="34" height="38" fill="#DCC3A0" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M214 196L231 178L248 196z" fill="#5B4A66" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><rect x="220" y="202" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="228.5" y="202" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="237" y="202" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="220" y="219" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="228.5" y="219" width="5" height="8" rx="1.5" fill="#FFD86B"/><rect x="237" y="219" width="5" height="8" rx="1.5" fill="#FFD86B"/>`;

/** Fort Sint Pieter with string lights and the grape flag, x 62 to 333, foot near y=170. */
const FORT = `<path d="M84 122Q140 102 195 104Q250 102 306 122L300 134H90z" fill="#F7FAFD" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/> <path d="M70 126L195 117V166L62 170z" fill="#B85A48" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M195 117L320 126L328 170L195 166z" fill="#A34A3C" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M76 134.6h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M92 133.5h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M108 132.3h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M124 131.2h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M140 130.1h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M156 129h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M172 127.9h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M84 142h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M100 140.9h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M116 139.8h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M132 138.7h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M148 137.5h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M164 136.4h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M180 135.3h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M76 150.6h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M92 149.5h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M108 148.3h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M124 147.2h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M140 146.1h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M156 145h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M172 143.9h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M84 158h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M100 156.9h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M116 155.8h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M132 154.7h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M148 153.5h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M164 152.4h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M180 151.3h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M76 166.6h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M92 165.5h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M108 164.3h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M124 163.2h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M140 162.1h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M156 161h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M172 159.9h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M204 126.6h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M220 127.8h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M236 128.9h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M252 130h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M268 131.1h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M284 132.2h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M300 133.3h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M212 135.2h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M228 136.3h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M244 137.4h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M260 138.6h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M276 139.7h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M292 140.8h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M204 142.6h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M220 143.8h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M236 144.9h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M252 146h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M268 147.1h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M284 148.2h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M300 149.3h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M212 151.2h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M228 152.3h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M244 153.4h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M260 154.6h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M276 155.7h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M292 156.8h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M204 158.6h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M220 159.8h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M236 160.9h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M252 162h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M268 163.1h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M284 164.2h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/><path d="M300 165.3h7" stroke="#8E3B32" stroke-width="1.6" stroke-linecap="round"/> <path d="M66 122L195 112L324 122V130L195 120L66 130z" fill="#F0DDB8" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M188 119L195 118L202 119V167H188z" fill="#F0DDB8" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M66 129l7 -1l-2 42h-9z" fill="#F0DDB8" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M324 129l-7 -1l2 42h9z" fill="#F0DDB8" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/> <path d="M118 169v-20a10 10 0 0 1 20 0v19z" fill="#4A2F33" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><path d="M122 168v-18a6 6 0 0 1 12 0v17.5z" fill="#FFD86B"/> <rect x="92" y="140" width="10" height="6" rx="2" fill="#4A2F33"/><rect x="160" y="140" width="10" height="6" rx="2" fill="#4A2F33"/><rect x="222" y="140" width="10" height="6" rx="2" fill="#4A2F33"/><rect x="254" y="140" width="10" height="6" rx="2" fill="#4A2F33"/><rect x="286" y="140" width="10" height="6" rx="2" fill="#4A2F33"/> <path d="M286 122V72" stroke="#2A1E30" stroke-width="2.4"/><path d="M287 74Q299 70 309 74T333 74V99Q321 103 311 99T287 99z" fill="#FFF3DD" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"/><circle cx="309" cy="88.5" r="8" fill="#9B6BC6" stroke="#2A1E30" stroke-width="1.5"/><path d="M309 80.5Q309 77 312 76.5Q314.5 78.5 309 80.5z" fill="#7FAE6E" stroke="#2A1E30" stroke-width="1"/><circle cx="306.2" cy="88" r="1.1" fill="#2A1E30"/><circle cx="311.8" cy="88" r="1.1" fill="#2A1E30"/><path d="M306.8 91Q309 93 311.2 91" fill="none" stroke="#2A1E30" stroke-width="1.1" stroke-linecap="round"/><path d="M72 134Q133 146 195 126Q257 146 318 134" fill="none" stroke="#2A1E30" stroke-width="1.3"/><circle cx="72" cy="136" r="3.2" fill="#FFD86B" stroke="#2A1E30" stroke-width="1"/><circle cx="92.5" cy="138.7" r="3.2" fill="#F28FA6" stroke="#2A1E30" stroke-width="1"/><circle cx="113" cy="140.3" r="3.2" fill="#8FC1E3" stroke="#2A1E30" stroke-width="1"/><circle cx="133.5" cy="140" r="3.2" fill="#A8CC8C" stroke="#2A1E30" stroke-width="1"/><circle cx="154" cy="137.6" r="3.2" fill="#FFD86B" stroke="#2A1E30" stroke-width="1"/><circle cx="174.5" cy="133.3" r="3.2" fill="#F28FA6" stroke="#2A1E30" stroke-width="1"/><circle cx="195" cy="128" r="3.2" fill="#8FC1E3" stroke="#2A1E30" stroke-width="1"/><circle cx="215.5" cy="133.3" r="3.2" fill="#A8CC8C" stroke="#2A1E30" stroke-width="1"/><circle cx="236" cy="137.6" r="3.2" fill="#FFD86B" stroke="#2A1E30" stroke-width="1"/><circle cx="256.5" cy="140" r="3.2" fill="#F28FA6" stroke="#2A1E30" stroke-width="1"/><circle cx="277" cy="140.3" r="3.2" fill="#8FC1E3" stroke="#2A1E30" stroke-width="1"/><circle cx="297.5" cy="138.7" r="3.2" fill="#A8CC8C" stroke="#2A1E30" stroke-width="1"/><circle cx="318" cy="136" r="3.2" fill="#FFD86B" stroke="#2A1E30" stroke-width="1"/>`;

/** A snowman, feet at y=24. */
const SNOWMAN = `<g stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"><circle cy="10" r="14" fill="#fff"/><circle cy="-11" r="10" fill="#fff"/><path d="M-9 -3Q0 2 9 -3L8 2Q0 6 -8 2zM5 1l5 11h-6l-3 -9z" fill="#C8372F"/><path d="M-8 -18h16M-5.5 -18v-9h11v9z" fill="#2A1E30"/><circle cx="-3.5" cy="-12" r=".8" fill="#2A1E30"/><circle cx="3.5" cy="-12" r=".8" fill="#2A1E30"/><path d="M0 -10l8 2l-8 1.5z" fill="#F28C28" stroke-width="1"/></g>`;

/** A street lamp with a wreath. */
const LAMP = `<g stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"><circle cy="-34" r="17" fill="#FFD86B" opacity=".3" stroke="none"/><path d="M0 14V-26M-6 14h12" fill="none" stroke-width="3"/><path d="M-6 -27h12l2 -13h-16z" fill="#FFE29A"/><path d="M-10 -40h20l-10 -8z" fill="#2A1E30"/><circle cy="-13" r="6.5" fill="none" stroke="#4E7E5C" stroke-width="4.5"/><circle cy="-6.5" r="2" fill="#C8372F" stroke-width="1"/></g>`;

/** A decorated Christmas tree. */
const TREE = `<g><rect x="-3.5" y="22" width="7" height="9" fill="#8A6446" stroke="#2A1E30" stroke-width="1.6"/><path d="M0 -34L13 -14H7L18 4H10L23 23H-23L-10 4H-18L-7 -14H-13z" fill="#4E7E5C" stroke="#2A1E30" stroke-width="2" stroke-linejoin="round"/><path d="M-5 -20Q0 -17 5 -20M-9 -4Q0 2 11 -5M-13 15Q0 21 15 14" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><g stroke="#2A1E30" stroke-width=".9"><circle cx="-5" cy="-9" r="2.6" fill="#FFD86B"/><circle cx="6" cy="1" r="2.6" fill="#F28FA6"/><circle cx="-9" cy="8" r="2.6" fill="#8FC1E3"/><circle cx="3" cy="12" r="2.6" fill="#FFD86B"/><circle cx="14" cy="19" r="2.6" fill="#D7443A"/><circle cx="-14" cy="20" r="2.6" fill="#F28FA6"/></g><path d="M0 -43l2.5 5.2 5.7.7-4.2 3.9 1.1 5.6L0 -30.4l-5.1 2.8 1.1-5.6-4.2-3.9 5.7-.7z" fill="#FFD86B" stroke="#2A1E30" stroke-width="1.4" stroke-linejoin="round"/></g>`;

/** A terrace table under a parasol. COLOR is swapped in. */
const PARASOL = `<g stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"><ellipse cx="0" cy="4" rx="15" ry="5" fill="#A8764E"/><path d="M0 4v17M-8 21h16" fill="none"/><path d="M0 2V-38" fill="none"/><path d="M-27 -22Q-22 -46 0 -48Q22 -46 27 -22Q20 -27 13.5 -22Q7 -27 0 -22Q-7 -27 -13.5 -22Q-20 -27 -27 -22z" fill="COLOR"/><path d="M-13.5 -22Q-10 -44 0 -48Q10 -44 13.5 -22Q7 -27 0 -22Q-7 -27 -13.5 -22z" fill="#FFF3DD"/><rect x="-9" y="-6" width="5" height="8" rx="1" fill="#FFD86B"/><rect x="4" y="-6" width="5" height="8" rx="1" fill="#FFD86B"/></g>`;

/** The band: three elves dressed as Elvis (the jumpsuit, the gold suit, the leather suit). viewBox 64 x 88. */
/** Handmade snowmen (2026-12-26): lumpy, a bit lopsided, each one a little
 *  different, with stick arms, a carrot nose and a scarf. Feet at y=24. */
export const HAND_SNOWMEN: string[] = [
  `<g stroke="#2A1E30" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="M-15 12c-1-9 6-14 14-13 9 0 15 6 14 14-1 8-7 12-15 11-8 0-13-4-13-12z" fill="#fff"/><path d="M-9-9c0-7 5-11 10-10 6 1 10 5 9 11-1 6-5 9-10 9-6 0-9-4-9-10z" fill="#fff"/><path d="M-8-15l15-3-1-3-13 2z" fill="#3A3436"/><path d="M-4-26l9-2 2 8-11 2z" fill="#3A3436"/><circle cx="-2" cy="-11" r="1.3" fill="#2A1E30" stroke="none"/><circle cx="4" cy="-12" r="1.3" fill="#2A1E30" stroke="none"/><path d="M1-8l8 1-8 2z" fill="#E8894A"/><path d="M-9-2q9 4 17-1" stroke="#C8372F" stroke-width="4"/><path d="M5-1l3 8" stroke="#C8372F" stroke-width="3.5"/><path d="M-14 4l-12-7M-21 0l-2-5M13 3l11-9M20-3l4 0" fill="none"/><circle cx="0" cy="6" r="1.2" fill="#2A1E30" stroke="none"/><circle cx="1" cy="12" r="1.2" fill="#2A1E30" stroke="none"/></g>`,
  `<g stroke="#2A1E30" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="M-14 13c0-10 5-15 13-15 10 1 14 8 13 15-1 7-6 11-14 11-7 0-12-4-12-11z" fill="#fff"/><path d="M-7-6c-1-6 3-10 8-10 6 0 8 4 8 9 0 6-4 8-8 8-5 0-8-2-8-7z" fill="#fff"/><path d="M-6-14c3-6 10-6 13-1z" fill="#4E7E5C"/><circle cx="1" cy="-19" r="2.5" fill="#FFF3DD"/><circle cx="-1" cy="-9" r="1.2" fill="#2A1E30" stroke="none"/><circle cx="5" cy="-8" r="1.2" fill="#2A1E30" stroke="none"/><path d="M2-5l7 2-7 1z" fill="#E8894A"/><path d="M-7 0q8 3 15 0" stroke="#4E7E5C" stroke-width="4"/><path d="M-13 6l-11 4M-20 9l-1 5M13 5l10-10" fill="none"/></g>`,
  `<g stroke="#2A1E30" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="M-16 14c1-11 7-15 15-14 10 1 15 7 13 15-1 7-8 10-15 10-9 0-14-3-13-11z" fill="#fff"/><path d="M-10-1c-1-6 4-10 10-9 7 1 9 5 8 10-1 5-5 7-10 7-5 0-8-3-8-8z" fill="#fff"/><path d="M-7-14c-1-6 4-9 8-8 5 1 7 4 6 8-1 5-4 6-8 6-4 0-6-2-6-6z" fill="#fff"/><path d="M-8-18l14-1" stroke="#C8372F" stroke-width="3"/><circle cx="-2" cy="-14" r="1.1" fill="#2A1E30" stroke="none"/><circle cx="3" cy="-14" r="1.1" fill="#2A1E30" stroke="none"/><path d="M0-11l6 1-6 1z" fill="#E8894A"/><path d="M-9 2l-11-9M-17-4l-3-3M9 3l12-2" fill="none"/></g>`,
];
/** A snowy mountain spruce: tall, dark and narrow, snow on every tier. Base at y=0. */
const SPRUCE = `<g stroke="#2A1E30" stroke-width="1.6" stroke-linejoin="round"><rect x="-2.5" y="-6" width="5" height="7" fill="#6B4E3A"/><path d="M0-62L10-44H6L15-28H9L19-10H-19L-9-28H-15L-6-44H-10Z" fill="#2F5A44"/></g><g fill="#fff"><path d="M0-62L5-53Q0-50-5-53Z"/><path d="M-6-44Q0-40 6-44L8-41Q0-37-8-41Z"/><path d="M-9-28Q0-24 9-28L12-25Q0-20-12-25Z"/><path d="M-19-10Q0-6 19-10L17-7Q0-3-17-7Z"/></g>`;
/** A skier standing with skis and poles. Feet at y=0. */
const SKIER = `<g stroke="#2A1E30" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="M-14 0H14" stroke-width="2.4" stroke="#C8372F"/><path d="M-4-14L-5-1M4-14L5-1" stroke-width="3" stroke="#3A3436"/><rect x="-6" y="-28" width="12" height="15" rx="4" fill="#8FC1E3"/><circle cy="-33" r="5.5" fill="#E8C49A"/><path d="M-6-35q6-9 12 0z" fill="#C8372F"/><path d="M-8-24L-12-1M8-24L12-1" stroke="#5A4A44"/></g>`;

/** A skier walking with skis over one shoulder, facing right. 40 x 48, feet at the bottom. */
export const SKIER_WALKING = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -44 40 48"><g stroke="#2A1E30" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="M-17-30L17-38" stroke="#C8372F" stroke-width="2.6"/><path d="M-3-12L-7 1M3-12L6 1" stroke="#3A3436" stroke-width="3"/><path d="M-9 2h5M3 2h6" stroke="#3A3436" stroke-width="2.6"/><rect x="-6" y="-26" width="12" height="15" rx="4" fill="#B5D68E"/><circle cx="1" cy="-31" r="5.5" fill="#E8C49A"/><path d="M-5-33q6-9 12 0z" fill="#4E7E5C"/><circle cx="1" cy="-40" r="2" fill="#FFF3DD"/><path d="M4-23L9-34" fill="none"/></g></svg>`;


export const ELVIS_ELVES: string[] = [
  `<svg viewBox="0 0 64 88"><g stroke="#2A1E30" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"> <path d="M24 66L17 80H29L32 70L35 80H47L40 66z" fill="#fff"/><path d="M17 80q-7 0 -8 -4q-1 8 5 9h15v-5zM47 80q7 0 8 -4q1 8 -5 9H35v-5z" fill="#C8372F"/> <path d="M22 48Q32 44 42 48L41 68H23z" fill="#fff"/><path d="M28.5 47L32 57L35.5 47z" fill="#F9D7BC" stroke-width="1.5"/> <path d="M22 49L13 58L17 63L24 57M42 49L51 58L47 63L40 57" fill="#fff"/><path d="M13 58l-3 6l7 1z" fill="#C8372F" stroke-width="1.4"/><path d="M51 58l3 6l-7 1z" fill="#C8372F" stroke-width="1.4"/> <rect x="22" y="63" width="20" height="5.5" rx="1" fill="#C8372F"/><circle cx="32" cy="65.7" r="4" fill="#FFD86B" stroke-width="1.5"/> <path d="M21 51L19 41L30 47zM43 51L45 41L34 47z" fill="#C8372F"/> <path d="M19 29L6 21L18 37zM45 29L58 21L46 37z" fill="#F6C9A8"/> <path d="M18 28Q18 46 32 46Q46 46 46 28Q46 20 32 20Q18 20 18 28z" fill="#F9D7BC"/> <path d="M17 30Q12 12 26 11Q29 3 41 7Q53 11 47 30L45 37L42 36L42.5 25Q35 27 29 21Q26 25 21.5 25L22 36L19 37z" fill="#3A2C52"/><path d="M27 14Q34 8 42 13" fill="none" stroke="#6B5F96" stroke-width="2.4"/> <path d="M22 28h9v3.5q0 4 -4.5 4t-4.5 -4zM33 28h9v3.5q0 4 -4.5 4t-4.5 -4zM31 29.5h2" fill="#6A4A2A" stroke="#D69B2D" stroke-width="1.8"/> <path d="M27.5 40Q32 43 37.5 38.5" fill="none" stroke-width="1.7"/></g> <g stroke="#2A1E30" stroke-width="1.7" stroke-linejoin="round"><path d="M38 9Q42 -1 55 3Q49 6 52 14Q45 8 38 9z" fill="#C8372F"/><circle cx="55.5" cy="4" r="3" fill="#FFD86B"/></g><g transform="rotate(-28 32 62)" stroke="#2A1E30" stroke-width="1.7"><rect x="36" y="58.5" width="25" height="4.5" fill="#6A4A2A"/><rect x="58" y="56.5" width="6" height="8" rx="1.5" fill="#6A4A2A"/><path d="M15 61Q13 52 21 53Q26 55 29 54Q37 52 37 60.5Q37 70 29 68Q26 66 21 69Q13 70 15 61z" fill="#D9853B"/><circle cx="29" cy="61" r="3.2" fill="#2A1E30"/></g></svg>`,
  `<svg viewBox="0 0 64 88"><g stroke="#2A1E30" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"> <path d="M24 66L17 80H29L32 70L35 80H47L40 66z" fill="#F2C14E"/><path d="M17 80q-7 0 -8 -4q-1 8 5 9h15v-5zM47 80q7 0 8 -4q1 8 -5 9H35v-5z" fill="#4E7E5C"/> <path d="M22 48Q32 44 42 48L41 68H23z" fill="#F2C14E"/><path d="M28.5 47L32 57L35.5 47z" fill="#F9D7BC" stroke-width="1.5"/> <path d="M22 49L13 58L17 63L24 57M41 49L53 41L57 46L43 57" fill="#F2C14E"/><path d="M13 58l-3 6l7 1z" fill="#4E7E5C" stroke-width="1.4"/><path d="M53 41l5 -3l1.5 6.5z" fill="#4E7E5C" stroke-width="1.4"/> <circle cx="59.5" cy="38" r="2.8" fill="#F9D7BC" stroke-width="1.5"/><path d="M60 36L61.5 30" stroke="#2A1E30" stroke-width="4"/><path d="M60 36L61.5 30" stroke="#F9D7BC" stroke-width="1.8"/><rect x="22" y="63" width="20" height="5.5" rx="1" fill="#4E7E5C"/><circle cx="32" cy="65.7" r="4" fill="#FFD86B" stroke-width="1.5"/> <path d="M21 51L19 41L30 47zM43 51L45 41L34 47z" fill="#4E7E5C"/> <path d="M19 29L6 21L18 37zM45 29L58 21L46 37z" fill="#F6C9A8"/> <path d="M18 28Q18 46 32 46Q46 46 46 28Q46 20 32 20Q18 20 18 28z" fill="#F9D7BC"/> <path d="M19.5 39L17 29Q14 20 19 14Q11 5 24 3Q39 0 45 9Q50 18 47 29L44.5 39L41.5 36L42 25Q38 19 31 20Q24 20.5 22 26L22.5 36z" fill="#2F2342"/><path d="M20 9Q30 4 40 10M23 15Q32 10 42 17" fill="none" stroke="#75679F" stroke-width="2"/><path d="M29 20q6 1 4 5.5q-1 2 -3 .8" fill="none" stroke="#2F2342" stroke-width="2.6"/><path d="M22.5 27Q26 24.4 30 26.6M34.5 25.6Q38 23.2 41.5 26" fill="none" stroke-width="2.2"/><path d="M23.5 31Q26.5 28.5 29.5 31M34.5 31Q37.5 28.5 40.5 31" fill="none" stroke-width="1.7"/><circle cx="26.8" cy="32" r="1.9" fill="#2A1E30" stroke="none"/><circle cx="37.5" cy="32" r="1.9" fill="#2A1E30" stroke="none"/><path d="M27 40.5Q33 42.5 38 37.5" fill="none" stroke-width="1.7"/></g> <g stroke="#2A1E30" stroke-width="1.7" stroke-linejoin="round"><path d="M38 9Q42 -1 55 3Q49 6 52 14Q45 8 38 9z" fill="#4E7E5C"/><circle cx="55.5" cy="4" r="3" fill="#FFD86B"/></g><g stroke="#2A1E30" stroke-width="1.6"><path d="M14 60L22 46" stroke-width="5.5" stroke-linecap="round"/><path d="M14 60L22 46" stroke="#8B8798" stroke-width="2.8" stroke-linecap="round"/><circle cx="23" cy="44" r="4.3" fill="#D7D3E0"/></g></svg>`,
  `<svg viewBox="0 0 64 88"><g stroke="#2A1E30" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"> <path d="M24 66L17 80H29L32 70L35 80H47L40 66z" fill="#57506B"/><path d="M17 80q-7 0 -8 -4q-1 8 5 9h15v-5zM47 80q7 0 8 -4q1 8 -5 9H35v-5z" fill="#C8372F"/> <path d="M22 48Q32 44 42 48L41 68H23z" fill="#57506B"/><path d="M28.5 47L32 57L35.5 47z" fill="#F9D7BC" stroke-width="1.5"/> <path d="M22 49L13 58L17 63L24 57M42 49L51 58L47 63L40 57" fill="#57506B"/><path d="M13 58l-3 6l7 1z" fill="#C8372F" stroke-width="1.4"/><path d="M51 58l3 6l-7 1z" fill="#C8372F" stroke-width="1.4"/> <rect x="22" y="63" width="20" height="5.5" rx="1" fill="#C8372F"/><circle cx="32" cy="65.7" r="4" fill="#FFD86B" stroke-width="1.5"/> <path d="M21 51L19 41L30 47zM43 51L45 41L34 47z" fill="#C8372F"/> <path d="M19 29L6 21L18 37zM45 29L58 21L46 37z" fill="#F6C9A8"/> <path d="M18 28Q18 46 32 46Q46 46 46 28Q46 20 32 20Q18 20 18 28z" fill="#F9D7BC"/> <path d="M20 41L16.5 30Q12 13 25 9Q29 4 37 7Q51 9 47.5 30L44 41L40.5 37L42 27Q41 23 41.5 19Q35 27 28 23.5Q25 27 22 25.5L23.5 37z" fill="#2F2342"/><path d="M24 14Q31 9 39 12M29 19Q36 19 40 14" fill="none" stroke="#75679F" stroke-width="2"/><path d="M22.5 28Q26 25.4 30 27.6M34.5 27.1Q38 24.7 41.5 27.5" fill="none" stroke-width="2.2"/><path d="M23.5 31Q26.5 28.5 29.5 31M34.5 31Q37.5 28.5 40.5 31" fill="none" stroke-width="1.7"/><circle cx="26.8" cy="32" r="1.9" fill="#2A1E30" stroke="none"/><circle cx="37.5" cy="32" r="1.9" fill="#2A1E30" stroke="none"/><path d="M27 40.5Q33 42.5 38 37.5" fill="none" stroke-width="1.7"/></g> <g stroke="#2A1E30" stroke-width="1.7" stroke-linejoin="round"><path d="M38 9Q42 -1 55 3Q49 6 52 14Q45 8 38 9z" fill="#C8372F"/><circle cx="55.5" cy="4" r="3" fill="#FFD86B"/></g><g transform="rotate(-28 32 62)" stroke="#2A1E30" stroke-width="1.7"><rect x="36" y="58.5" width="25" height="4.5" fill="#6A4A2A"/><rect x="58" y="56.5" width="6" height="8" rx="1.5" fill="#6A4A2A"/><path d="M15 61Q13 52 21 53Q26 55 29 54Q37 52 37 60.5Q37 70 29 68Q26 66 21 69Q13 70 15 61z" fill="#C8372F"/><circle cx="29" cy="61" r="3.2" fill="#2A1E30"/></g></svg>`,
];

/** Put a drawing at x, y. */
const at = (art: string, x: number, y: number, k = 1) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k})">${art}</g>`;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Where things go on a square, in drawing units. */
export type Scene = {
  W: number;
  H: number;
  /** Where the ground starts. */
  G: number;
  cx: number;
  /** How far the square spreads sideways and up and down, next to a phone. */
  sx: number;
  sy: number;
};

/** A phone picture is 390 x 766 with the ground at 190. */
const BASE = { H: 766, G: 190 };

export function sceneFor(W: number, H: number, G: number): Scene {
  return { W, H, G, cx: W / 2, sx: Math.min((W / 2 - 4) / 191, 2.5), sy: (H - G) / (BASE.H - BASE.G) };
}
const down = (s: Scene, y: number) => s.G + (y - BASE.G) * s.sy;

/** The path round the square. t runs 0 to 1, clockwise from the top. */
export const pathAt = (s: Scene, t: number) => {
  const a = -Math.PI / 2 + t * Math.PI * 2;
  return { x: s.cx + Math.cos(a) * 124 * s.sx, y: down(s, 464) + Math.sin(a) * 204 * s.sy };
};

/** Each booth: x and top on a phone picture, and how wide it is. */
const SPOTS: Partial<Record<Booth, [number, number, number]>>[] = [
  { santa: [195, 206, 132], cabin: [80, 298, 148], soup: [310, 298, 148], gifts: [195, 382, 174], cheese: [80, 498, 152], gluhwein: [310, 498, 152], fondue: [195, 614, 132] },
  { match: [178, 206, 128], trivia: [76, 296, 146], wish: [314, 296, 146], rink: [195, 396, 180], craft: [80, 500, 146], center: [310, 490, 146], booth: [195, 606, 122], ski: [300, 148, 142] },
];
export function spotFor(s: Scene, plaza: number, b: Booth): { x: number; y: number; size: number } {
  const [x, top, size] = SPOTS[plaza]?.[b] ?? [195, 400, 140];
  const half = (size * 150) / 180 / 2;
  return { x: s.cx + (x - 195) * s.sx, y: down(s, top + half) - half, size };
}

/** The band's stage: its left edge, and where the elves' feet stand. */
export const stageFor = (s: Scene, plaza: number) => ({ x: s.W > 500 ? s.cx - 190 * s.sx + 24 : plaza ? 8 : 6, feet: s.G + (plaza ? 74 : 95) * s.sy });

const stars = (s: Scene) =>
  `<g fill="#fff" opacity=".7">${range(Math.round(s.W / 60))
    .map((i) => `<circle cx="${((i * 97 + 62) % s.W).toFixed(0)}" cy="${(s.G - 138 + ((i * 53) % 48)).toFixed(0)}" r="${i % 3 ? 1.6 : 1.2}"/>`)
    .join("")}</g>`;

const ellipse = (s: Scene, cy: number, rx: number, ry: number, paint: string) => `<ellipse cx="${s.cx}" cy="${down(s, cy).toFixed(1)}" rx="${(rx * s.sx).toFixed(1)}" ry="${(ry * s.sy).toFixed(1)}" ${paint}/>`;

/** Market folk (2026-12-26, Gigi): grape people with a beer or a cone of
 *  Belgian fries, and a high table. Feet at y=0. */
const folk = (coat: string, prop: string, hat = "") =>
  `<g stroke="#2A1E30" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M-5 0v-11M5 0v-11" stroke="#3A3436" stroke-width="3.5"/><path d="M-11 -10q-1 -19 11 -21q12 2 11 21z" fill="${coat}"/><path d="M-8 -29q8 4 16 0" stroke="#C8372F" stroke-width="4"/><circle cy="-40" r="11" fill="#9A6BC9"/><circle cx="-6" cy="-36" r="2" fill="#F2A7B8" stroke="none"/><circle cx="6" cy="-36" r="2" fill="#F2A7B8" stroke="none"/><circle cx="-3.5" cy="-41" r="1.3" fill="#2A1E30" stroke="none"/><circle cx="3.5" cy="-41" r="1.3" fill="#2A1E30" stroke="none"/><path d="M-3 -36q3 3 6 0" fill="none"/>${hat || `<path d="M0 -51q2 -5 6 -6" fill="none" stroke="#4E7E5C" stroke-width="2"/>`}${prop}</g>`;
const STEIN = (x: number, y: number) =>
  `<path d="M${x - 4} ${y + 4}l-6 6" fill="none"/><rect x="${x}" y="${y - 6}" width="9" height="12" rx="1.5" fill="#F2B632"/><path d="M${x + 9} ${y - 3}q5 0 5 4t-5 4" fill="none"/><path d="M${x - 1} ${y - 6}q2 -4 5.5 -2q3 -3 5.5 1q1 2 -1 1h-9z" fill="#fff"/>`;
const FRIES = (x: number, y: number) =>
  `<path d="M${x + 6} ${y + 6}l6 4" fill="none"/><path d="M${x - 3} ${y - 9}l2 -6M${x} ${y - 9}l0 -8M${x + 3} ${y - 9}l-1 -6M${x + 6} ${y - 9}l2 -7" stroke="#F2C14E" stroke-width="2.6"/><path d="M${x - 5} ${y - 9}h13l-6.5 15z" fill="#fff"/><path d="M${x - 2} ${y - 9}l4.5 10M${x + 3} ${y - 9}l-1.5 12" stroke="#C8372F" stroke-width="1.6"/>`;
const BEER_FOLK = folk("#4E7E5C", STEIN(12, -24), `<path d="M-11 -44q0 -13 11 -13t11 13z" fill="#C8372F"/><path d="M-12 -45h24" stroke-width="4" stroke="#F5F1E6"/><circle cy="-59" r="3" fill="#F5F1E6"/>`);
const CHEERS_FOLK = folk("#B5443A", STEIN(-21, -36).replace("l-6 6", "l6 6"), `<path d="M-10 -47q10 -12 20 0z" fill="#3A5A8C"/><circle cy="-59" r="2.5" fill="#fff"/>`);
const FRIES_FOLK = folk("#3A5A8C", FRIES(-17, -22), `<path d="M-12 -43q1 -15 12 -15t12 15" fill="none" stroke="#5A4A44" stroke-width="2.2"/><circle cx="-11" cy="-41" r="4.5" fill="#F28FA6"/><circle cx="11" cy="-41" r="4.5" fill="#F28FA6"/><path d="M-8 -47q4 -6 8 -4q4 -3 8 3" fill="#6B4E3A"/>`);
const FRIES_FOLK2 = folk("#C98A3E", FRIES(13, -22), `<path d="M-9 -48h18l-2 -6h-14z" fill="#B5443A"/>`);
const HIGH_TABLE = `<g stroke="#2A1E30" stroke-width="1.6" stroke-linejoin="round"><path d="M0 -26V0M-8 0h16" fill="none" stroke-width="3"/><ellipse cy="-27" rx="16" ry="4" fill="#A8764E"/>${STEIN(-10, -36)}<path d="M4 -31h10l-5 -1z" fill="#fff"/><path d="M5 -31l1 -5M8 -31v-6M11 -31l1 -5" stroke="#F2C14E" stroke-width="2.4"/></g>`;

/**
 * People on both sides of the Market Square, past the booths (2026-12-26):
 * someone with a beer and someone with fries on the left, a high table with
 * a cheers and more fries on the right. At most two of each. None on a phone.
 */
function marketSides(s: Scene): string {
  const { W, H, G, cx, sx } = s;
  const clear = 119 * sx + 100;
  const leftW = cx - clear - 18;
  const rightW = W - 18 - (cx + clear);
  if (leftW < 70 || rightW < 70) return "";
  const lx = 18 + leftW / 2;
  const rx = cx + clear + rightW / 2;
  const span = H - 40 - G;
  return (
    at(BEER_FOLK, lx - 18, G + span * 0.5, 1.1) +
    at(FRIES_FOLK, lx + 20, G + span * 0.8, 1.1) +
    at(HIGH_TABLE, rx + 16, G + span * 0.46, 1.1) +
    at(CHEERS_FOLK, rx - 20, G + span * 0.48, 1.1) +
    at(FRIES_FOLK2, rx + 10, G + span * 0.82, 1.1)
  );
}

function marketSquare(s: Scene): string {
  const { W, H, G, cx } = s;
  // Big round cobbles, laid like bricks.
  let stones = "";
  for (let y = G + 4, r = 0; y < H; y += 30, r++) for (let x = (cx % 40) - 80 + (r % 2) * 20; x < W; x += 40) stones += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="36" height="26" rx="9" fill="#DDD7CC"/>`;
  // Extra houses either side on a wide screen.
  let more = "";
  for (let x = cx - 195 - 240; x > -248; x -= 240) more += at(HOUSES, x, G - 236);
  for (let x = cx + 195 + 8; x < W; x += 240) more += at(HOUSES, x, G - 236);
  const n = Math.round(W / 26);
  const sag = (x: number) => G + 2 + 16 * Math.sin((x / W) * Math.PI);
  const flags = range(n)
    .map((i) => {
      const x = (W / n) * (i + 0.5);
      return `<path d="M${(x - 9).toFixed(1)} ${sag(x).toFixed(1)}h18l-9 17z" fill="${["#B5443A", "#FFD86B", "#4E7E5C"][i % 3]}" stroke="#2A1E30" stroke-width="1.5" stroke-linejoin="round"/>`;
    })
    .join("");
  const k = 1.05;
  return `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1F1E4B"/><stop offset="1" stop-color="#2F2A63"/></linearGradient><clipPath id="plaza">${ellipse(s, 476, 191, 282, "")}</clipPath></defs>
<rect width="${W}" height="${G + 2}" fill="url(#sky)"/>${stars(s)}
<rect y="${G}" width="${W}" height="${H - G}" fill="#ECE6DB"/>
${ellipse(s, 476, 191, 282, 'fill="#CEC7BB"')}<g clip-path="url(#plaza)">${stones}</g>
${ellipse(s, 464, 124, 204, 'fill="none" stroke="#B3A896" stroke-width="28"')}
${more}${at(VRIJTHOF, cx - 195, G - 236)}<path d="M0 ${G}H${W}" stroke="#2A1E30" stroke-width="2"/>
<path d="M0 ${G + 2}Q${cx} ${G + 34} ${W} ${G + 2}" fill="none" stroke="#2A1E30" stroke-width="2"/>${flags}
${at(LAMP, W - 24, G + 80)}${at(PARASOL.replaceAll("COLOR", "#B5443A"), 40, H - 36, k)}${at(PARASOL.replaceAll("COLOR", "#4E7E5C"), W - 40, H - 36, k)}${marketSides(s)}`;
}

/** The snowy mountains at the back right of the Village Green once the
 *  slopes open (2026-12-26; moved back right 2026-12-27, Gigi). */
const MOUNTAIN = (s: Scene, y0: number, wide: number) =>
  // Back right of the Village Green (2026-12-27, Gigi): snowy peaks with a ski run and a lift.
  `<g transform="translate(${s.W - 390 * Math.min(wide, 1.25)} ${y0 + 20}) scale(${Math.min(wide, 1.25)} 1)" stroke="#2A1E30" stroke-width="1.6" stroke-linejoin="round">`
  + `<path d="M150 172L215 92L245 120L300 30L350 96L372 78L420 172Z" fill="#C9D6E3"/>`
  + `<path d="M300 30L284 56L296 62L304 52L314 64L326 58Z" fill="#fff"/><path d="M215 92L204 108L214 112L222 104L231 110Z" fill="#fff"/><path d="M372 78L364 92L374 94L382 88Z" fill="#fff"/>`
  + `<path d="M298 40C276 70 318 92 292 120C276 140 304 152 290 168" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round"/>`
  + `<path d="M298 40C276 70 318 92 292 120C276 140 304 152 290 168" fill="none" stroke="#9FB9C9" stroke-width="1.2" stroke-dasharray="3 4"/>`
  + `<path d="M232 166L322 56" fill="none" stroke="#5A4A44" stroke-width="1.2"/>`
  + `<g fill="#5E5A66" stroke-width="1"><rect x="254" y="132" width="3" height="16"/><rect x="284" y="96" width="3" height="16"/></g>`
  + `<g fill="#C8372F" stroke-width="1"><rect x="244" y="150" width="8" height="5" rx="1"/><rect x="270" y="118" width="8" height="5" rx="1"/><rect x="298" y="84" width="8" height="5" rx="1"/></g>`
  + `<g fill="#2F5A44" stroke-width="1"><path d="M190 172l7 -16l7 16z"/><path d="M204 172l6 -13l6 13z"/><path d="M340 172l7 -15l7 15z"/><path d="M356 172l6 -12l6 12z"/></g>`
  + `</g>`;

function villageGreen(s: Scene, snow = false): string {
  const { W, H, G, cx } = s;
  const wide = W / 390;
  const y0 = G - 190;
  let bits = "";
  for (let i = 0; i < Math.round(30 * wide); i++) {
    const x = ((i * 137) % 100) / 100 * W;
    const y = G + 50 + (((i * 61) % 100) / 100) * (H - G - 110);
    bits += i % 3 ? `<path d="M${x.toFixed(0)} ${y.toFixed(0)}q9 -5 18 0" stroke="#DCE6EE"/>` : `<path d="M${x.toFixed(0)} ${y.toFixed(0)}l2.5 -6l2.5 6l2.5 -5l2.5 5" stroke="#A9C3A2"/>`;
  }
  const f = H - 28;
  const pickets = range(Math.ceil(W / 17))
    .map((i) => `<path d="M${4 + i * 17} ${H + 2}V${f}l4.5 -6l4.5 6V${H + 2}z" fill="#fff" stroke="#9AA8B5" stroke-width="1"/>`)
    .join("");
  const span = W / Math.max(4, Math.round(W / 98));
  const bows = range(Math.round(W / span) + 1);
  const garland = bows.map((i) => `<path d="M${(i * span).toFixed(1)} ${f + 2}q${(span / 2).toFixed(1)} 20 ${span.toFixed(1)} 0" fill="none" stroke="#4E7E5C" stroke-width="6" stroke-linecap="round"/>`).join("");
  const ribbons = bows
    .map((i) => `<g transform="translate(${(i * span).toFixed(1)} ${f + 2})"><path d="M0 0l-9 -5v10zM0 0l9 -5v10z" fill="#C8372F" stroke="#2A1E30" stroke-width="1.2" stroke-linejoin="round"/><circle cx="0" cy="0" r="2.6" fill="#C8372F" stroke="#2A1E30" stroke-width="1.2"/></g>`)
    .join("");
  return `<defs><linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1E2B4F"/><stop offset="1" stop-color="#4C6A97"/></linearGradient></defs>
<rect width="${W}" height="${G + 10}" fill="url(#dusk)"/>${stars(s)}
${snow ? MOUNTAIN(s, y0, wide) : ""}<g transform="translate(0 ${y0}) scale(${wide} 1)"><path d="M0 170Q60 140 130 152T270 148T390 168V260H0z" fill="#C9D9E8"/></g>
${at(FORT, cx - 195, y0 + 14)}
<g transform="translate(0 ${y0}) scale(${wide} 1)"><path d="M0 188Q90 170 195 180T390 186V260H0z" fill="#E3ECF4"/><path d="M0 224Q120 198 230 210T390 206V260H0z" fill="#F5F8FB"/></g>
<rect y="${G + 60}" width="${W}" height="${H - G - 60}" fill="#F5F8FB"/>
<g fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${bits}</g>
${ellipse(s, 464, 124, 204, 'fill="none" stroke="#fff" stroke-width="36"')}${ellipse(s, 464, 124, 204, 'fill="none" stroke="#E2D4BD" stroke-width="28"')}
${at(TREE, W - 28, G + 30, 0.95)}${at(TREE, W - 72, G + 48, 0.62)}
<path d="M0 ${f + 6}H${W}M0 ${f + 16}H${W}" stroke="#C9D5DF" stroke-width="4"/>${pickets}${garland}${ribbons}
${sides(s, f)}${at(TREE, 38, H - 54, 1.1)}${at(TREE, W - 38, H - 54, 1.1)}${at(HAND_SNOWMEN[0], W - 96, H - 54)}`;
}

/**
 * A few things on both sides of the green, past the booths (2026-12-26, Gigi:
 * at most two of each on the page). Two snowy spruce, one handmade snowman
 * (the other sits in the corner) and one skier resting (the other walks the
 * far hill). Kept low on the left so the elf band's stage stays clear. On a
 * phone there's no room, so none.
 */
function sides(s: Scene, fence: number): string {
  const { W, G, cx, sx } = s;
  const clear = 119 * sx + 100; // half the width the booths take up
  const leftW = cx - clear - 18;
  const rightW = W - 18 - (cx + clear);
  if (leftW < 70 || rightW < 70) return "";
  const lx = 18 + leftW / 2;
  const rx = cx + clear + rightW / 2;
  const span = fence - G;
  return (
    at(SPRUCE, lx - 16, G + span * 0.55, 1.15) +
    at(SKIER, lx + 22, G + span * 0.8, 1) +
    at(SPRUCE, rx + 14, G + span * 0.42, 1.05) +
    at(HAND_SNOWMEN[1], rx - 18, G + span * 0.68, 1)
  );
}

/** The whole picture behind the booths. */
export const sceneSvg = (s: Scene, plaza: number, snow = false) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s.W} ${s.H}">${plaza === 0 ? marketSquare(s) : villageGreen(s, snow)}</svg>`;

/** The soft glow behind booth names, so they read over the path. */
export const GROUND = ["#E4DFD5", "#F5F8FB"];

/** The band's little wooden stage, with colored lights. */
export function stageSvg(width: number): string {
  const lights = Math.round(width / 12);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width + 4} 22"><g transform="translate(2 2)" stroke="#2A1E30" stroke-width="1.8" stroke-linejoin="round"><path d="M5 0H${width - 5}L${width} 8H0z" fill="#C08A58"/><rect x="0" y="8" width="${width}" height="10" rx="1.5" fill="#8A5A38"/></g>${range(lights)
    .map((i) => `<circle cx="${(2 + (width / lights) * (i + 0.5)).toFixed(1)}" cy="15" r="2" fill="${["#FFD86B", "#F28FA6", "#8FC1E3", "#A8CC8C"][i % 4]}"/>`)
    .join("")}</svg>`;
}
