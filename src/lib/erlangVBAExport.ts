/**
 * Erlang C VBA Export — generates .xlsm Excel files with embedded
 * VBA module so every HC cell carries a live =HC_ErlangC(...) formula.
 *
 * Architecture:
 *   1. Build a workbook with three sheets:
 *      • "HC Heatmap"   — formula cells (=HC_ErlangC)
 *      • "Parameters"   — input params used for the calculation
 *      • "VBA Code"     — copy-pasteable VBA source (reference only)
 *   2. Attach the pre-compiled vbaProject.bin blob so Excel loads the
 *      functions automatically when the user enables macros.
 *
 * VBA functions exposed to the spreadsheet:
 *   HC_ErlangC(volume, AHT_sec, interval_sec, targetSL, threshold_sec, shrinkagePct)
 *   HC_ErlangC_Raw(volume, AHT_sec, interval_sec, targetSL, threshold_sec)
 *   HC_ServiceLevel(agents, volume, AHT_sec, interval_sec, threshold_sec)
 *   HC_ErlangA(volume, AHT_sec, interval_sec)
 *   HC_Occupancy(agents, volume, AHT_sec, interval_sec)
 */

import * as XLSX from "xlsx";

// ── Pre-compiled vbaProject.bin (Excel OLE2 binary with ErlangC VBA module) ───
// Generated from a real Excel workbook with the ErlangC_WFM module compiled.
// Setting wb.vbaraw embeds compiled VBA so formulas work immediately when the
// user opens the file and enables macros — no manual Alt+F11 paste needed.
// eslint-disable-next-line max-len
const VBA_PROJECT_BIN_B64 = "0M8R4KGxGuEAAAAAAAAAAAAAAAAAAAAAPgADAP7/CQAGAAAAAAAAAAAAAAABAAAAAQAAAAAAAAAAEAAAAgAAAAIAAAD+////AAAAAAAAAAD////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////9////BwAAACAAAAAEAAAABQAAAAYAAAAKAAAAHgAAAAkAAAD+////CwAAAAwAAAANAAAADgAAAA8AAAAaAAAAEQAAABIAAAATAAAAFAAAABUAAAAWAAAAFwAAABgAAAAZAAAACAAAABsAAAAcAAAAHQAAAB8AAAAlAAAAIQAAAP7///8iAAAAIwAAACQAAAAmAAAA/v////7//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////1IAbwBvAHQAIABFAG4AdAByAHkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWAAUA//////////8MAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACCzAfiA9twBAwAAAAAoAAAAAAAAVgBCAEEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAQD//////////wUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACCzAfiA9twBILMB+ID23AEAAAAAAAAAAAAAAABUAGgAaQBzAFcAbwByAGsAYgBvAG8AawAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGgACAf////8HAAAA/////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADnAwAAAAAAAFMAaABlAGUAdAAxAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAAIACAAAAAkAAAD/////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAN8DAAAAAAAAAQAAAAIAAAADAAAABAAAAAUAAAAGAAAABwAAAAgAAAAJAAAACgAAAAsAAAAMAAAADQAAAA4AAAAPAAAA/v///xEAAAASAAAAEwAAABQAAAAVAAAAFgAAABcAAAAYAAAAGQAAABoAAAAbAAAAHAAAAB0AAAAeAAAAHwAAAP7///8hAAAAIgAAACMAAAAkAAAAJQAAACYAAAAnAAAAKAAAACkAAAD+////KwAAACwAAAAtAAAALgAAAC8AAAAwAAAAMQAAADIAAAAzAAAANAAAADUAAAA2AAAANwAAADgAAAA5AAAAOgAAAP7///88AAAAPQAAAD4AAAA/AAAAQAAAAEEAAABCAAAAQwAAAEQAAABFAAAARgAAAEcAAABIAAAASQAAAEoAAABLAAAATAAAAE0AAABOAAAATwAAAFAAAABRAAAAUgAAAFMAAABUAAAAVQAAAFYAAABXAAAAWAAAAFkAAABaAAAAWwAAAFwAAABdAAAAXgAAAF8AAABgAAAAYQAAAGIAAABjAAAAZAAAAGUAAABmAAAAZwAAAGgAAAD+////agAAAGsAAABsAAAAbQAAAG4AAABvAAAAcAAAAHEAAAByAAAA/v///3QAAAB1AAAAdgAAAHcAAAB4AAAAeQAAAHoAAAB7AAAAfAAAAH0AAAB+AAAAfwAAAIAAAAABFgMAAPAAAADSAgAA1AAAAAACAAD/////2QIAAC0DAAAAAAAAAQAAAKQCQJAAAP//IwAAAIgAAAC2AP//AQEAAAAA/////wAAAAD///////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAAAwAAAAUAAAAHAAAA//////////8BAQgAAAD/////eAAAAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAE1FAAD///////8AAAAA//8AAAAA//8BAQAAAADfAP//AAAAABgA//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8oAAAAAgBTTP////8AAAEAUxD/////AAABAFOU/////wAAAAACPP////8AAP//AQEAAAAAAQBOADAAewAwADAAMAAyADAAOAAxADkALQAwADAAMAAwAC0AMAAwADAAMAAtAEMAMAAwADAALQAwADAAMAAwADAAMAAwADAAMAAwADQANgB9AAAAAAAAAP////8BAUAAAAACgP7//////yAAAAD/////MAAAAAIB//8AAAAAAAAAAP//////////AAAAAAAAAAAdAAAAJQAAAP////9AAAAAAAD//wAAAQAAAAAAAAAAAP///////////////wAAAAD//////////////////////////wAAAAD//////////////////////////wAAAAAAAAAA//8AAP///////wAAAAD///////////////////////////////8AAP///////wAAAAAAAN8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD+ygEAAAD/////AQEIAAAA/////3gAAAD/////AAABsLAAQXR0cmlidXQAZSBWQl9OYW0AZSA9ICJUaGkAc1dvcmtib28QayINCgqMQmFzAQKMMHswMDAyMFA4MTktABAwAwhDBwAUAhIBJDAwNDZ9gQ18R2xvYmFsAdAQU3BhYwGSRmFsBHNlDGRDcmVhdAhhYmwVH1ByZWSQZWNsYQAGSWQAsQhUcnUNQkV4cG8Ec2UUHFRlbXBsAGF0ZURlcml2AwISkkJ1c3RvbWkGegREAzIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAARYDAADwAAAA0gIAANQAAAAAAgAA/////9kCAAAtAwAAAAAAAAEAAACkAoEMAAD//yMAAACIAAAAtgD//wEBAAAAAP////8AAAAA////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAMAAAAFAAAABwAAAP//////////AQEIAAAA/////3gAAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//wAAAABNRQAA////////AAAAAP//AAAAAP//AQEAAAAA3wD//wAAAAAYAP//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////KAAAAAIAU0z/////AAABAFMQ/////wAAAQBTlP////8AAAAAAjz/////AAD//wEBAAAAAAEATgAwAHsAMAAwADAAMgAwADgAMgAwAC0AMAAwADAAMAAtADAAMAAwADAALQBDADAAMAAwAC0AMAAwADAAMAAwADAAMAAwADAAMAA0ADYAfQAAAAAAAAD/////AQFAAAAAAoD+//////8gAAAA/////zAAAAACAf//AAAAAAAAAAD//////////wAAAAD7AQAAHQAAACUAAAD/////QAAAAAAA//8AAAEAAAAAAAAAAAD///////////////8AAAAA//////////////////////////8AAAAA//////////////////////////8AAAAAAAAAAP//AAD///////8AAAAA////////////////////////////////AAD///////8AAAAAAADfAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/soBAAAA/////wEBCAAAAP////94AAAA/////wAAAaiwAEF0dHJpYnV0AGUgVkJfTmFtAGUgPSAiU2hlQGV0MSINCgroQgRhcwJ0MHswMDDAMjA4MjAtACAECA5DABQCHAEkMDA0NgJ9DXxHbG9iYWwhAcRTcGFjAZJGYQhsc2UMZENyZWEQdGFibBUfUHJlIGRlY2xhAAZJZBEAq1RydQ1CRXhwCG9zZRQcVGVtcABsYXRlRGVyaQZ2AiSSQnVzdG9tDGl6BEQDMgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEUAcgBsAGEAbgBnAEMAXwBXAEYATQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAYAAIABgAAAAIAAAD/////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAACcXAAAAAAAAXwBfAFMAUgBQAF8AMgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAgEDAAAABAAAAP////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAARAIAAAAAAABfAF8AUwBSAFAAXwAzAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAACAf///////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACoAAAAWBAAAAAAAAF8AVgBCAEEAXwBQAFIATwBKAEUAQwBUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAaAAIA////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOwAAAGwLAAAAAAAAaSArIAMDDQMRTmV4dCBpB4MFA4EBGEINCkVuDGQgBS8Yf0NfUHcJs4BJZgBEPD0gMDAgVGhlALWEv1B3yYB8MDoAvWl0CEABZcmAGE4gghhPcoC3gAQaQZAdMZIdjrdyaG8fh1/DP0E+xECBUUEpOoogQQk9wCkvIE7JSItBPYApQkFUMSAtggloKiAogQJCAV8eT0NgYWxjU0wiTkaTSGBUX3NlYwctBQZ0AGhyZXNob2xk/4sHjpwMXIMgQDETTBZbxg0/E2mHFcBFQ1PCiMClQSnDgKGA1CgtKE4AB4IDYihLLy8gQYM5YlFGAGluZE1pbkFn8GVudHMEUwjddU4GK4BhcmdldFNMRy7/YiqHdCwqyhEAKxMkIVGChaXhCDrgWD0g+XlB4XkHgHaEgaEHZ3VhcmQHgRIjCMMBPSAyMDACMINURG8gV2hpWGxlIIMxglksJSssgiBKLikgPCB0Bh2zgH7DCT4gZAkBb06AGTJOYRA6IIUN4wAtIOHEEkxvb3BjD40g4GYTrmGApGljhnsgSEOGXwRFZDh2b2x1oLIDD6pVYGludGVydnxhbBRk7jgmPFNnxQNzAGhyaW5rYWdl+FBjdJlA5BVFk6oRggIvIpzHHHpDCFg6II89IPooxAsqZmPAjmkMAy/KC9E0SlVwKOozKKBLBG4/zELAAaQmwsYhm6ohLyBwMTAwKWFTUMX2O1/8UmGlxYQafzyFMaoqzgb/R1it8AuMBgevPBQJXxxAV+9fHKCCwAyfHG7dGDEPYAJ/exc/HTwd7zrzXXgZjxdQBY8XU3AxaWNlTGX4dmVs1DXwLOBS9UPlFf//GESMPzeDAf8Y0Ae2j18X/6KRUhdTknMSIFT0CHUXaRj/dTNZDLAUH2tRSgAwfALkT/0DBiyPNKEtaQxPF0MX4JTNP0xikKE/TGdBP0xLoT//FP8UzEYME5oXnylnQf8gEr9nJBKTViECPyh+RV8PAV4PT2NjdXBhbvxjed8lwKzfJbMMdQHER//3DoUBOg5LO9wQ7CPPEUUkP5YK7xFHO0kCT1TAhigxPY8kY40kgBRjCZ4j////////////BQD//wAAAABghDoC////////////////BQD//wAAAAArEjwCaAIAAAIAAGAAAAAA//////////8AAAAAAAAAAAAAAAAAAAAA/////wAAAAAAAAAAAAAAAOgBAAAFAP////8CAAYABgAAAAAAAAAAAIwEAAEAAAAAaYMuAv///////////////wUA//8AAAAACAIAAIQAAABpgzAC////////////////BQD//wAAAAAoAgAAhAAAAGmDPgL///////////////8FAP//AAAAAHJVQAEAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAAAEAAAAAAAAfngAAAAAAAB/AAAAAAAAAAAaAAAAAAAAABEAAAAAAAAAAAAAABEAAAAAAAAAAAADABAAAAAAAAAAAAACAAAAAAAAAAAA////////////////////////////////////////////////////////////////////////////////////////////////DAAAAAAAABIAAGEBAAAAAAAAAAACACQAAAAAAAAOAAJlAAQEBAwAAAAAAAASAQARBAAAAAAAAAAAAgAgAAAAAAAAfyQAAAAAAAAOAAJlAAQEBAwAAAAAAAASAgCxBQAAAAAAAAAAAgAoAAAAAAAADgAEdwAEBAQEBAwAAAAAAAASAwARCAAAAAAAAAAAAgASAAAAAAAAfygAAAAAAAAOAAR3AAIEBAQEDAAAAAAAABIEANEJAAAAAAAAAAACADAAAAAAAAAOAAaVAAIEBAQEBAQMAAAAAAAAEgUAEQwAAAAAAAAAAAIABgAAAAAAAH8sAAAAAAAADgAFhgACBAQEBAQMAAAAAAAAEgYA8Q0AAAAAAAAAAAIALAAAAAAAAA4ABYIABAIEBAQEDAAAAAAAABIHABEQAAAAAAAAAAACAAYAAAAAAAB/JAAAAAAAAA4AA2wABAQEBAwAAAAAAAASCACxEQAAAAAAAAAAAgAoAAAAAAAADgAEcwAEAgQEBCAAAAAAAAB/AAAAAAAAAACEAAAAYIQwAv///////////////wUA//8AAAAAKxJUApgFAAAFAABgAAAAAP//////////AAAAAAAAAAByVUAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAaAAAAAAAAABEAAAAAAAAAAAACAP///////////////wAAAAAQAAAACABQAPEAAAAAAAAAAAACAAAAAGAIAPz/////////////////////////AAAAALEAAAAAAAAAAAABANEAAAAAAAAAAAABAAAAAAALAAsACwBQAJECAAAAAAAAAAACAAEAAGAIAPz/////////////////////////AAAAALEAAAAAAAAAAAABANEAAAAAAAAAAAABAAAAAAALAAsACwBgAEEFAAAAAAAAAAACAAIAAGAQAPz/////////////////////////AAAAALEAAAAAAAAAAAABANEAAAAAAAAAAAABAPEAAAAAAAAAAAABABEBAAAAAAAAAAABAAAAAAALAAsACwALAAsAYAABBwAAAAAAAAAAAgADAABgEAD8/////////////////////////wAAAADRAAAAAAAAAAAAAQDxAAAAAAAAAAAAAQARAQAAAAAAAAAAAQBBAQAAAAAAAAAAAQAAAAAACAALAAsACwALAHgAYQkAAAAAAAAAAAIABAAAYBgA/f////////////////////////8AAAAAcQEAAAAAAAAAAAEA8QAAAAAAAAAAAAEAkQEAAAAAAAAAAAEAQQEAAAAAAAAAAAEAEQEAAAAAAAAAAAEAwQEAAAAAAAAAAAEAAAAAAAgACwALAAsACwALAAsAaABhCwAAAAAAAAAAAgAFAABgFAD9/////////////////////////wAAAABxAQAAAAAAAAAAAQDxAAAAAAAAAAAAAQCRAQAAAAAAAAAAAQBBAQAAAAAAAAAAAQARAQAAAAAAAAAAAQAAAAAACAALAAsACwALAAsAaACBDQAAAAAAAAAAAgAGAABgFAD9/////////////////////////wAAAADxAQAAAAAAAAAAAQBxAQAAAAAAAAAAAQDxAAAAAAAAAAAAAQCRAQAAAAAAAAAAAQARAQAAAAAAAAAAAQAAAAAACwAIAAsACwALAAsAWABhDwAAAAAAAAAAAgAHAABgDAD9/////////////////////////wAAAABxAQAAAAAAAAAAAQDxAAAAAAAAAAAAAQCRAQAAAAAAAAAAAQAAAAAACwALAAsACwBgAEERAAAAAAAAAAACAAgAAGAQAP3/////////////////////////AAAAAPEBAAAAAAAAAAABAHEBAAAAAAAAAAABAPEAAAAAAAAAAAABAJEBAAAAAAAAAAABAAAAAAALAAgACwALAAsAAAAAAAAAYgAAAAAAAH8AAAAAAAAAAP////////////9YCAAAAAAAAAAAAAAQAAAACAD/////AAAAAP///////8xhtQAAAwD/CTgAAAkEAADkBAMAAAAAAAAAAAABAAQAAgAgASoAXABHAHsAMAAwADAAMgAwADQARQBGAC0AMAAwADAAMAAtADAAMAAwADAALQBDADAAMAAwAC0AMAAwADAAMAAwADAAMAAwADAAMAA0ADYAfQAjADQALgAyACMAOQAjAEMAOgBcAFAAcgBvAGcAcgBhAG0AIABGAGkAbABlAHMAXABDAG8AbQBtAG8AbgAgAEYAaQBsAGUAcwBcAE0AaQBjAHIAbwBzAG8AZgB0ACAAUwBoAGEAcgBlAGQAXABWAEIAQQBcAFYAQgBBADcALgAxAFwAVgBCAEUANwAuAEQATABMACMAVgBpAHMAdQBhAGwAIABCAGEAcwBpAGMAIABGAG8AcgAgAEEAcABwAGwAaQBjAGEAdABpAG8AbgBzAAAAAAAAAAAAAAAAABoBKgBcAEcAewAwADAAMAAyADAAOAAxADMALQAwADAAMAAwAC0AMAAwADAAMAAtAEMAMAAwADAALQAwADAAMAAwADAAMAAwADAAMAAwADQANgB9ACMAMQAuADkAIwAwACMAQwA6AFwAUAByAG8AZwByAGEAbQAgAEYAaQBsAGUAcwBcAE0AaQBjAHIAbwBzAG8AZgB0ACAATwBmAGYAaQBjAGUAXAByAG8AbwB0AFwATwBmAGYAaQBjAGUAMQA2AFwARQBYAEMARQBMAC4ARQBYAEUAIwBNAGkAYwByAG8AcwBvAGYAdAAgAEUAeABjAGUAbAAgADEANgAuADAAIABPAGIAagBlAGMAdAAgAEwAaQBiAHIAYQByAHkAAAAAAAAAAAAAAAAAvAAqAFwARwB7ADAAMAAwADIAMAA0ADMAMAAtADAAMAAwADAALQAwADAAMAAwAC0AQwAwADAAMAAtADAAMAAwADAAMAAwADAAMAAwADAANAA2AH0AIwAyAC4AMAAjADAAIwBDADoAXABXAGkAbgBkAG8AdwBzAFwAUwB5AHMAdABlAG0AMwAyAFwAcwB0AGQAbwBsAGUAMgAuAHQAbABiACMATwBMAEUAIABBAHUAdABvAG0AYQB0AGkAbwBuAAAAAAAAAAAAAAAAACgBKgBcAEcAewAyAEQARgA4AEQAMAA0AEMALQA1AEIARgBBAC0AMQAwADEAQgAtAEIARABFADUALQAwADAAQQBBADAAMAA0ADQARABFADUAMgB9ACMAMgAuADgAIwAwACMAQwA6AFwAUAByAG8AZwByAGEAbQAgAEYAaQBsAGUAcwBcAEMAbwBtAG0AbwBuACAARgBpAGwAZQBzAFwATQBpAGMAcgBvAHMAbwBmAHQAIABTAGgAYQByAGUAZABcAE8ARgBGAEkAQwBFADEANgBcAE0AUwBPAC4ARABMAEwAIwBNAGkAYwByAG8AcwBvAGYAdAAgAE8AZgBmAGkAYwBlACAAMQA2AC4AMAAgAE8AYgBqAGUAYwB0ACAATABpAGIAcgBhAHIAeQAAAAAAAAAAAAAAAAADAAIAAgABAAYAEgIAABQCAQAWAgEAGAIAABoCAQAcAgEAHgL///////8AAAAA//8AAMX4RWwGAP//////////////////////////////////AAD///////8CAAEA//////////////////////////////////8BAAAAAAAAAAAAAAAAAAAAAAAAAKQCAwAYAFQAaABpAHMAVwBvAHIAawBiAG8AbwBrABQAMAAxADYAYwA0ADcAYQAwADcAYwD//yUCGABUAAEWAwAD8AAAANoKAADUAAAAsAEAAP////8ICwAAJBMAAAAAAAABAAAApAJ6vAAA//8DAAAAAAAAALYA//8BAQAAAAD/////AAAAAP//CAD//wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAADAAAABQAAAAcAAAD//////////wEBCAAAAP////94AAAAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//8AAAAATUUAAP///////wAAAAD//wAAAAD//wEBAAAAAN8A//8AAAAACAD//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////ygAAAAAADYK/////wAAAAACPBAA//8AAAAAAjwYAP//AAAAAAI8/////wAA//8BAQAAAAAAAAEAAAAAAP////8BAZgIAAArEiwCyAAAAAAAAGAAAAAA//////////8AAAAAAAAAAAAAAAAAAAAA/////wAAAAAAAAAAAAAAAFgAAAAFAP////8AAAkACQAAAAAAAAAAAIwCAAEAAAAAaYMuAv///////////////wUA//8AAAAAeAAAAIQAAABpgzAC////////////////BQD//wAAAAD/////hAAAAGCEGAD///////////////8FAP//AAAAAGCEMgL///////////////8DAP//AAAAACsSOAKQAQAAAQAAYAAAAAD//////////wAAAAAAAAAAAAAAAAAAAAD/////AAAAAAAAAAAAAAAAIAEAAAUA/////wEACAAIAAAAAAAAAAAAjAIAAQAAAABpgy4C////////////////BQD//wAAAABAAQAAhAAAAGmDMAL///////////////8FAP//AAAAAP////+EAAAAYIQYAP///////////////wUA//8AAAAAYIQ6Av///////////////wUA//8AAAAAKxI8AmgCAAACAABgAAAAAP//////////AAAAAAAAAAAAAAAAAAAAAP////8AAAAAAAAAAAAAAADoAQAABQD/////AgAGAAYAAAAAAAAAAACMBAABAAAAAGmDLgL///////////////8FAP//AAAAAAgCAACEAAAAaYMwAv///////////////wUA//8AAAAAKAIAAIQAAABpgz4C////////////////BQD//wAAAABIAgAAhAAAAGmDQAL///////////////8FAP//AAAAAP////+EAAAAKxJEAnADAAADAABgAAAAAP//////////AAAAAAAAAAAAAAAAAAAAAP////8AAAAAAAAAAAAAAADAAgAAAwD/////AwAKAAoAAAAAAAAAAACMBAABAAAAAGmDMAL///////////////8FAP//AAAAAOACAACEAAAAaYM+Av///////////////wUA//8AAAAAAAMAAIQAAABpg0AC////////////////BQD//wAAAAAgAwAAhAAAAGmDRgL///////////////8FAP//AAAAAP////+EAAAAYIQuAv///////////////wMA//8AAAAAYIRKAv///////////////wMA//8AAAAAKxJMAqAEAAAEAABgAAAAAP//////////AAAAAAAAAAAAAAAAAAAAAP////8AAAAAAAAAAAAAAADIAwAAAwD/////BAAGAAYAAAAAAAAAAACMBgADAAAAAGmDTgL///////////////8FAP//AAAAAOgDAACEAAAAaYM+Av///////////////wUA//8AAAAACAQAAIQAAABpg1AC////////////////BQD//wAAAAAoBAAAhAAAAGmDRgL///////////////8FAP//AAAAAEgEAACEAAAAaYNAAv///////////////wUA//8AAAAAaAQAAIQAAABpg1IC////////////////BQD//wAAAAD/////hAAAAGCEMAL///////////////8FAP//AAAAACsSVAKYBQAABQAAYAAAAAD//////////wAAAAAAAAAAAAAAAAAAAAD/////AAAAAAAAAAAAAAAA+AQAAAMA/////wUABQAFAAAAAAAAAAAAjAUAAwAAAABpg04C////////////////BQD//wAAAAAYBQAAhAAAAGmDPgL///////////////8FAP//AAAAADgFAACEAAAAaYNQAv///////////////wUA//8AAAAAWAUAAIQAAABpg0YC////////////////BQD//wAAAAB4BQAAhAAAAGmDQAL///////////////8FAP//AAAAAP////+EAAAAKxJWApAGAAAGAABgAAAAAP//////////AAAAAAAAAAAAAAAAAAAAAP////8AAAAAAAAAAAAAAADwBQAABQD/////BgAFAAUAAAAAAAAAAACMBQADAAAAAGmDWAL///////////////8DAP//AAAAABAGAACEAAAAaYNOAv///////////////wUA//8AAAAAMAYAAIQAAABpgz4C////////////////BQD//wAAAABQBgAAhAAAAGmDUAL///////////////8FAP//AAAAAHAGAACEAAAAaYNAAv///////////////wUA//8AAAAA/////4QAAAArEloCSAcAAAcAAGAAAAAA//////////8AAAAAAAAAAAAAAAAAAAAA/////wAAAAAAAAAAAAAAAOgGAAAFAP////8HAAUABQAAAAAAAAAAAIwDAAMAAAAAaYNOAv///////////////wUA//8AAAAACAcAAIQAAABpgz4C////////////////BQD//wAAAAAoBwAAhAAAAGmDUAL///////////////8FAP//AAAAAP////+EAAAAKxJcAv////8IAABgAAAAAP//////////AAAAAAAAAAAAAAAAAAAAAP////8AAAAAAAAAAAAAAACgBwAABQD/////CAAEAAQAAAAAAAAAAACMBAADAAAAAGmDWAL///////////////8DAP//AAAAAMAHAACEAAAAaYNOAv///////////////wUA//8AAAAA4AcAAIQAAABpgz4C////////////////BQD//wAAAAAACAAAhAAAAGmDUAL///////////////8FAP//AAAAAP////+EAAAA///////////IAAAAAAAAAJABAACgBAAAmAUAAHADAACQBgAASAcAAGgCAAD///////////////8CgyoC/////wAAAAD/////iAgAAAAA////////AAAAAP//////////AAAAAP////8dAAAAJQAAAP////9oBwAACQAJAAAAAAAAAAAAAAAAAAAAAAD//////////////////////////0gHAAD/////////////////////////////////////WAgAAAAAAAAAAAAAEAAAAAgA/////wAAAAD///////////////////////////////8AAA4AIAgAAMX4RWwGAAEkACoAXABSAGYAZgBmAGYAKgAwADQANgBjADQANwBhADAANwBkAN8CABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD+ygEAPAAAgAgAAgAAAAAAAAAAgAkAAAAAAP////9CgQwABgAAAAgAAAAAgAgEDgAAABAAAAAAgQgECAAAACAAAAAAgQgEIgAAACgAAAAAgQgIJAAAAFAAAAAAgQgECgAAAHgAAAAAgQgECAAAAIgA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BwAgAFACrAAAAAcAAwCbAEcArAAAACcAXAJGAAAAegBqAAAAAAAAAKwAAQAgAE4CIAA+Ag8AHQAgAFACEAAgAFgCEAAgADQCJQBeAgIAJwBcAgAAAAAAAGkA//8IAwAA/////wADAAD/////AAAB+bMAQXR0cmlidXQAZSBWQl9OYW0AZSA9ICJFcmwAYW5nQ19XRk0AIg0KT3B0aW8AbiBFeHBsaWMAaXQNCg0KUHIIaXZhAMxGdW5jAwM4AmJCKEJ5VmEAbCBOIEFzIESAb3VibGUsIAMkikEHJCkHFA0KIAAAIERpbSBCBxQsIEJpAQxMb25nAx9CRQCTMQMKRm9yAB09ACAxIFRvIENMAG5nKFdvcmtzEGhlZXQFiy5SbwB1bmREb3duKMBOLCAwKSkDOQFoAQFIKEEgKiBCKQAgLyAoaABpAHMAVwBvAHIAawBiAG8AbwBrAP//QJAAAAAAAAAAAgAAADMDAAD//wwAUwBoAGUAZQB0ADEAFAAwADIANgBjADQANwBhADAANwBjAP//KQIMAFMAaABlAGUAdAAxAP//gQwAAAAAAAAYAgAAADMDAAD//xYARQByAGwAYQBuAGcAQwBfAFcARgBNABQAMAA0ADYAYwA0ADcAYQAwADcAZAD//yoCFgBFAHIAbABhAG4AZwBDAF8AVwBGAE0A//96vAAAAAAAADACAAAAKhMAAP///////wEBUAIAAP///////////////////////////////////////////////////////////////wACAAD//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////zACAAD/////////////////////////////////////////////////////////////////////////////////////k2vt+n91uk6JepF2uCwXsP////8BAAAATuYQMRd9xkqRiyhUNJTtbv////8BAAAAx8z5ezQvekOiMTpmjcuKlhgCAAABAAAA/////zAAAACAAAAAAAAwASsABgHILwAAAAALAAEEQgUERXhjZWyAKxAAAwRWQkH34hAABQRXaW4xNsF+EAAFBFdpbjMyB38QAAUEV2luNjR4fxAAAwRNYWOzshAABARWQkE2rSMQAAQEVkJBN64jEAAKBFZCQVByb2plY3S+vxAABgBzdGRvbGWTYBAABgBPZmZpY2UVdRAADARUaGlzV29ya2Jvb2t84xAACYAAAP8DAQBfRXZhbHVhdGUY2RAABgRTaGVldDHoGhAACwRFcmxhbmdDX1dGTffGEAAHBEVybGFuZ0LljxAAAQROZRAQAAEEQVgQEAABBGlgEBAAEQBXb3Jrc2hlZXRGdW5jdGlvbvMmEAAJAFJvdW5kRG93buwVEAAKBEVybGFuZ0NfUHcgnRAAAwRyaG9/zhAABgRDYWxjU0x8DxAABwRBSFRfc2VjZJEQAA0EdGhyZXNob2xkX3NlY608EAADAEV4cEuLEAANBEZpbmRNaW5BZ2VudHOkRhAACAR0YXJnZXRTTGfeEAAHAFJvdW5kVXDyaBAABQRndWFyZKj1EAAKBEhDX0VybGFuZ0M1yhAABgR2b2x1bWWbGBAADARpbnRlcnZhbF9zZWMT8BAADARzaHJpbmthZ2VQY3R0KRAADgRIQ19FcmxhbmdDX1Jhd8rjEAAPBEhDX1NlcnZpY2VMZXZlbN67EAAGBGFnZW50c9AgEAAKBEhDX0VybGFuZ0EzyhAADARIQ19PY2N1cGFuY3kzCRAAAwBNaW7msxAACARXb3JrYm9va2sYEAAC//8BAWAAAAAgAgIA//8iAgMA//8lAgAAAgD///////8pAgEAAgArAgIABAD///////8OAgEA//8QAgAA//////////////////////////////////////////////////8eAv////8FABAAAAABADYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFEsoABAAQAAAADADCqSgKQBgBIAgJICQDAIhQGSAMAAgBk5AQIBAAKABxWQkFQgHJvamVjdAUAGhgAAEACCgF2AAA9rQIWBwJyARQIBhIJAhKAxfhFbAYADAJKEjwCChYAATlzdGQQb2xlPgIZcwB0AABkAG8AbABlUAANAGgAJV4AAyoAXEd7MDAwMjCwNDMwLQAIBARDAAoDAg4BEjAwNDZ9IwAyLjAjMCNDOgBcV2luZG93cwBcU3lzdGVtMwQyXANlMi50bGIAI09MRSBBdXSAb21hdGlvbgAwgwABg0VPZmZpY4RFiE8AZoAAaQBjgkUanoARlIABgUUyREYAOEQwNEMtNUIARkEtMTAxQi2QQkRFNYBFQUGAQxo0gAUyiEWAmGdyYQBtIEZpbGVzXEBDb21tb24EBk0AaWNyb3NvZnQAIFNoYXJlZFwAT0ZGSUNFMTYAXE1TTy5ETEwGI4cQg00gMTYuMAggT2KBwSBMaWKwcmFyeQBLAAEPgtSIAwATggOkAhmCqABUaGlzV29ya4Bib29rRwAYgBOCVICraQBzAFfAWaByAGsAYsABb8ABKhrOCzLaCxzAEgBkAGkAcgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAACAf///////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGkAAABIAgAAAAAAAF8AXwBTAFIAUABfADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAIB/////woAAAD/////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcwAAACEHAAAAAAAAXwBfAFMAUgBQAF8AMQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAgD///////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACQAAAAVAEAAAAAAABQAFIATwBKAEUAQwBUAHcAbQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFAACAP///////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAJYAAABiAAAAAAAAAACqSEIBMUJ4M4CTHkICRQEFLMIhQJAiQggrBUIBGUJ8U2hlZXRUMUfCG1NAI2VAWHTQADEAGkgHMk4H4xsUgQzLGwvAHUVybABhbmdDX1dGTUhHABYBBABygJhhAABuAGcAQwBfsYBCRgBNgB8MCzIYCyFPIyoTAABNP3q8UiGAGwAAQz8QwgIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAJNLKrUDABAAAAD//wAAAAABAAIA//8AAAAAAQAAAAIAAAAAAAEAAgACAAAAAAABAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAAAclXAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAAYAAAAAAAB+AgAAAAAAAH4CAAAAAAAAfgIAAAAAAAB+AgAAAAAAAH4EAAAAAAAAfmAAAAAAAAB/AAAAAAAAAAAiAAAAAAAAABEAAAAAAAAAAAABABAAAAAAAAAAAAAAAFEBAAAAAAAAAAAAAKcoa7ucFf9EnEu82yJoEeMBAAkEAAAJOAAA5AQAAAAAAAABAP//////////AwADCgAA////////////////////////////////AAAAAIEBAAAAAAAAAAAAAAMKAAD/////////////gQAAAIIAAACDAAAAhAAAAIUAAACGAAAAhwAAAIgAAACJAAAAigAAAIsAAACMAAAAjQAAAI4AAACPAAAA/v///5EAAACSAAAAkwAAAJQAAACVAAAA/v///5cAAAD+////mQAAAJoAAACbAAAAnAAAAJ0AAACeAAAAnwAAAP7//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////wAAAACxAQAAAAAAAAAAAAABiCAAEQAAAAAAAAAAAAIAMQkAAAAAAAAAAAAA///////////QAAAAAAAAAAAAAAD//////////wkA8QcAAAAAAAAAAAAAsQMAAAAAAAAAAAAA4QMAAAAAAAAAAAAAEQgAAAAAAAAAAAAAQQgAAAAAAAAAAAAAcQgAAAAAAAAAAAAAoQgAAAAAAAAAAAAA0QgAAAAAAAAAAAAAAQkAAAAAAAAAAAAA//8AANEBAAAAAAAAAAAAAAQA8QIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMEEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADxBQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAYQcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAAAAAACAAAAAAAAAAAEAAAAAAAAAgoAAAAAAAAAVkJBUHJvamVjdAQAAAAAAAACDAAAAAAAAABUaGlzV29ya2Jvb2sCAAAAAAAAAgYAAAAAAAAAU2hlZXQxBAAAAAAAAAILAAAAAAAAAEVybGFuZ0NfV0ZNBAAAAAAAAAPvBAIAAAAAAMAAAAAAAABGEgAAAAAAAAJCAAAAAAAAAEM6XFByb2dyYW0gRmlsZXNcQ29tbW9uIEZpbGVzXE1pY3Jvc29mdCBTaGFyZWRcVkJBXFZCQTcuMVxWQkU3LkRMTAIAAAAAAAACAwAAAAAAAABWQkEQAAAAAAAACgECAAAAAAAAAAAAAP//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";

function b64ToUint8Array(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes  = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// ── VBA source code (embedded in "VBA Code" sheet for reference) ──────────────

export const ERLANG_VBA_SOURCE = `
'=============================================================
' ErlangC_WFM — Erlang C Functions for WFM Contact Center
' Generated by TransForce WFM
'
' INSTALLATION:
'   1. Open Excel → Alt+F11 (VBA Editor)
'   2. Insert → Module
'   3. Paste this entire code block
'   4. Close VBA Editor and save as .xlsm
'=============================================================
Attribute VB_Name = "ErlangC_WFM"
Option Explicit

'-------------------------------------------------------------
' PRIVATE: Erlang B (iterative, numerically stable)
'-------------------------------------------------------------
Private Function ErlangB(ByVal N As Double, ByVal A As Double) As Double
    Dim B As Double
    Dim i As Long
    B = 1
    For i = 1 To CLng(WorksheetFunction.RoundDown(N, 0))
        B = (A * B) / (i + A * B)
    Next i
    ErlangB = B
End Function

'-------------------------------------------------------------
' PRIVATE: Erlang C — P(wait > 0)
'-------------------------------------------------------------
Private Function ErlangC_Pw(ByVal N As Double, ByVal A As Double) As Double
    If A <= 0 Then ErlangC_Pw = 0: Exit Function
    If N <= 0 Or N <= A Then ErlangC_Pw = 1: Exit Function
    Dim B As Double, rho As Double
    B = ErlangB(N, A)
    rho = A / N
    ErlangC_Pw = B / (1 - rho * (1 - B))
End Function

'-------------------------------------------------------------
' PRIVATE: Service Level = P(wait <= threshold)
'-------------------------------------------------------------
Private Function CalcSL(ByVal N As Double, ByVal A As Double, _
                         ByVal AHT_sec As Double, ByVal threshold_sec As Double) As Double
    If A <= 0 Then CalcSL = 1: Exit Function
    If N <= 0 Or N <= A Then CalcSL = 0: Exit Function
    Dim Pw As Double
    Pw = ErlangC_Pw(N, A)
    CalcSL = 1 - Pw * Exp(-(N - A) * (threshold_sec / AHT_sec))
End Function

'-------------------------------------------------------------
' PRIVATE: Find minimum agents to achieve target SL
'-------------------------------------------------------------
Private Function FindMinAgents(ByVal A As Double, ByVal AHT_sec As Double, _
                                ByVal threshold_sec As Double, _
                                ByVal targetSL As Double) As Long
    If A <= 0 Then FindMinAgents = 0: Exit Function
    Dim N As Long
    N = WorksheetFunction.RoundDown(A, 0) + 1
    Dim guard As Long: guard = 2000
    Do While CalcSL(N, A, AHT_sec, threshold_sec) < targetSL And guard > 0
        N = N + 1
        guard = guard - 1
    Loop
    FindMinAgents = N
End Function

'=============================================================
' PUBLIC FUNCTIONS — Use these in spreadsheet cells
'=============================================================

'-------------------------------------------------------------
' HC_ErlangC
' Returns: Final headcount required (after shrinkage)
'
' Args:
'   volume        — Contacts arriving in the interval
'   AHT_sec       — Average Handle Time (seconds)
'   interval_sec  — Interval length in seconds (1800 = 30 min)
'   targetSL      — Target SL as decimal (0.80 = 80%)
'   threshold_sec — SLA answer threshold in seconds (e.g. 20)
'   shrinkagePct  — Shrinkage % (e.g. 25 for 25%)
'
' Example: =HC_ErlangC(120, 240, 1800, 0.8, 20, 25)
'-------------------------------------------------------------
Public Function HC_ErlangC(ByVal volume As Double, _
                            ByVal AHT_sec As Double, _
                            ByVal interval_sec As Double, _
                            ByVal targetSL As Double, _
                            ByVal threshold_sec As Double, _
                            ByVal shrinkagePct As Double) As Long
    If volume <= 0 Or interval_sec <= 0 Then HC_ErlangC = 0: Exit Function
    Dim A As Double
    A = (volume * AHT_sec) / interval_sec
    Dim raw As Long
    raw = FindMinAgents(A, AHT_sec, threshold_sec, targetSL)
    HC_ErlangC = WorksheetFunction.RoundUp(raw / (1 - shrinkagePct / 100), 0)
End Function

'-------------------------------------------------------------
' HC_ErlangC_Raw  — agents BEFORE shrinkage
'-------------------------------------------------------------
Public Function HC_ErlangC_Raw(ByVal volume As Double, _
                                ByVal AHT_sec As Double, _
                                ByVal interval_sec As Double, _
                                ByVal targetSL As Double, _
                                ByVal threshold_sec As Double) As Long
    If volume <= 0 Or interval_sec <= 0 Then HC_ErlangC_Raw = 0: Exit Function
    Dim A As Double
    A = (volume * AHT_sec) / interval_sec
    HC_ErlangC_Raw = FindMinAgents(A, AHT_sec, threshold_sec, targetSL)
End Function

'-------------------------------------------------------------
' HC_ServiceLevel  — achieved SL for given agent count
'-------------------------------------------------------------
Public Function HC_ServiceLevel(ByVal agents As Long, _
                                 ByVal volume As Double, _
                                 ByVal AHT_sec As Double, _
                                 ByVal interval_sec As Double, _
                                 ByVal threshold_sec As Double) As Double
    If agents <= 0 Or volume <= 0 Then HC_ServiceLevel = 1: Exit Function
    Dim A As Double
    A = (volume * AHT_sec) / interval_sec
    HC_ServiceLevel = CalcSL(agents, A, AHT_sec, threshold_sec)
End Function

'-------------------------------------------------------------
' HC_ErlangA  — traffic intensity (Erlangs)
'-------------------------------------------------------------
Public Function HC_ErlangA(ByVal volume As Double, _
                            ByVal AHT_sec As Double, _
                            ByVal interval_sec As Double) As Double
    If interval_sec <= 0 Then HC_ErlangA = 0: Exit Function
    HC_ErlangA = (volume * AHT_sec) / interval_sec
End Function

'-------------------------------------------------------------
' HC_Occupancy  — agent occupancy ratio
'-------------------------------------------------------------
Public Function HC_Occupancy(ByVal agents As Long, _
                              ByVal volume As Double, _
                              ByVal AHT_sec As Double, _
                              ByVal interval_sec As Double) As Double
    If agents <= 0 Or interval_sec <= 0 Then HC_Occupancy = 0: Exit Function
    Dim A As Double
    A = (volume * AHT_sec) / interval_sec
    HC_Occupancy = WorksheetFunction.Min(1, A / agents)
End Function
`;

// ── Types ─────────────────────────────────────────────────────────────────────

export interface IntervalParam {
  time:         string;    // "08:00"
  volume:       number;
  AHT_sec:      number;
  interval_sec: number;
  targetSL:     number;    // 0–1
  threshold_sec:number;
  shrinkagePct: number;
  /** Pre-computed HC value (used as fallback / Value sheet) */
  hcValue:      number;
}

export interface ChannelExportParams {
  channelName:     string;
  date:            string;    // "2026-06-05"
  intervals:       IntervalParam[];
  utilization?:    number;    // %, e.g. 85 for 85%
  staffedTimeHours?: number;  // agent shift hours per day, e.g. 8
}

export interface ExportOptions {
  title?:       string;
  author?:      string;
}

// ── Cell style helpers ────────────────────────────────────────────────────────

function hcCell(formula: string, fallbackValue: number): XLSX.CellObject {
  return {
    t: "n",
    f: formula,
    v: fallbackValue,
    z: "0",
  };
}

function headerCell(value: string): XLSX.CellObject {
  return { t: "s", v: value };
}

function numCell(value: number, fmt = "0"): XLSX.CellObject {
  return { t: "n", v: value, z: fmt };
}

function strCell(value: string): XLSX.CellObject {
  return { t: "s", v: value };
}

// ── Sheet 1: HC Heatmap with formulas ─────────────────────────────────────────

function buildHeatmapSheet(params: ChannelExportParams): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {};
  const intervals = params.intervals;

  // Row 0 — title
  ws["A1"] = strCell(`HC Requirement — ${params.channelName} — ${params.date}`);
  ws["A2"] = strCell("Formula: =HC_ErlangC(volume, AHT_sec, interval_sec, targetSL, threshold_sec, shrinkagePct)");
  ws["A3"] = strCell("Aktifkan macro (klik Enable Macros saat membuka file) — VBA sudah tertanam otomatis, tidak perlu install manual.");

  // Param cells — rows 4-5 (A4:C5 in Excel), currently blank
  ws["A4"] = strCell("Utilisasi (%)");
  ws["B4"] = numCell(params.utilization ?? 85);
  ws["C4"] = strCell("← persen utilisasi agent, mis. 85 untuk 85%");
  ws["A5"] = strCell("Staffed Time (jam)");
  ws["B5"] = numCell(params.staffedTimeHours ?? 9);
  ws["C5"] = strCell("← jam kerja efektif per agent per shift, mis. 9");

  // Row headers (row 8, shifted down to accommodate param block)
  const HEADER_ROW = 7;
  const DATA_START = 8;
  const UTIL_CELL    = "$B$4";  // Utilisasi %
  const STAFFED_CELL = "$B$5";  // Staffed Time (jam)

  const headers = ["Interval","Volume","AHT (sec)","Interval (sec)","Target SL","Threshold (sec)","Shrinkage %","HC (formula)","HC (value)","Erlang A","Occupancy %","Achieved SL %"];
  headers.forEach((h, ci) => {
    const addr = XLSX.utils.encode_cell({ r: HEADER_ROW - 1, c: ci });
    ws[addr] = headerCell(h);
  });

  // Data rows
  intervals.forEach((iv, ri) => {
    const row = DATA_START - 1 + ri;

    // Col indices: A=0 … L=11
    const colTime     = XLSX.utils.encode_cell({ r: row, c: 0  });
    const colVol      = XLSX.utils.encode_cell({ r: row, c: 1  });
    const colAHT      = XLSX.utils.encode_cell({ r: row, c: 2  });
    const colIntv     = XLSX.utils.encode_cell({ r: row, c: 3  });
    const colSL       = XLSX.utils.encode_cell({ r: row, c: 4  });
    const colThresh   = XLSX.utils.encode_cell({ r: row, c: 5  });
    const colShrink   = XLSX.utils.encode_cell({ r: row, c: 6  });
    const colHCForm   = XLSX.utils.encode_cell({ r: row, c: 7  });
    const colHCVal    = XLSX.utils.encode_cell({ r: row, c: 8  });
    const colErlA     = XLSX.utils.encode_cell({ r: row, c: 9  });
    const colOcc      = XLSX.utils.encode_cell({ r: row, c: 10 });
    const colAchSL    = XLSX.utils.encode_cell({ r: row, c: 11 });

    const excelRow = row + 1; // 1-based for formula references
    const B = `B${excelRow}`, C = `C${excelRow}`, D = `D${excelRow}`;
    const E = `E${excelRow}`, F = `F${excelRow}`, G = `G${excelRow}`;
    const H = `H${excelRow}`;

    ws[colTime]   = strCell(iv.time);
    ws[colVol]    = numCell(iv.volume);
    ws[colAHT]    = numCell(iv.AHT_sec);
    ws[colIntv]   = numCell(iv.interval_sec);
    ws[colSL]     = numCell(iv.targetSL, "0.00%");
    ws[colThresh] = numCell(iv.threshold_sec);
    ws[colShrink] = numCell(iv.shrinkagePct, "0.00%");

    // HC with Erlang C formula
    ws[colHCForm] = hcCell(
      `HC_ErlangC(${B},${C},${D},${E},${F},${G}*100)`,
      iv.hcValue,
    );
    ws[colHCVal]  = numCell(iv.hcValue);

    // Erlang A = volume × AHT / interval
    ws[colErlA]   = hcCell(
      `HC_ErlangA(${B},${C},${D})`,
      Math.round((iv.volume * iv.AHT_sec) / iv.interval_sec * 100) / 100,
    );

    // Occupancy
    const occupancy = iv.hcValue > 0
      ? Math.min(1, (iv.volume * iv.AHT_sec) / iv.interval_sec / iv.hcValue)
      : 0;
    ws[colOcc] = hcCell(
      `HC_Occupancy(${H},${B},${C},${D})`,
      Math.round(occupancy * 10000) / 10000,
    );

    // Achieved SL
    ws[colAchSL] = hcCell(
      `HC_ServiceLevel(${H},${B},${C},${D},${F})`,
      iv.hcValue > 0 ? iv.targetSL : 0,
    );
  });

  const lastDataRow = DATA_START - 1 + intervals.length;

  // ── Overall HC summary row ────────────────────────────────────────────────
  // Formula: ROUNDUP(SUM(HC intervals) / (util_fraction × staffed_intervals), 0)
  // where staffed_intervals = staffed_hours × 3600 / interval_sec
  const summaryRow  = lastDataRow + 2;  // one blank row gap
  const hcFirst     = DATA_START + 1;   // Excel 1-based row
  const hcLast      = DATA_START + intervals.length;
  const intSec      = intervals.length > 0 ? intervals[0].interval_sec : 1800;
  const invPerHour  = 3600 / intSec;    // intervals per hour (constant, not editable)

  // Fallback computed value
  const totalHC     = intervals.reduce((s, iv) => s + iv.hcValue, 0);
  const utilFrac    = (params.utilization ?? 85) / 100;
  const staffedHrs  = params.staffedTimeHours ?? 9;
  const overallHCFallback = Math.ceil(totalHC / (utilFrac * staffedHrs * invPerHour));

  ws[XLSX.utils.encode_cell({ r: summaryRow, c: 0 })]  = strCell("HC Overall Required");
  ws[XLSX.utils.encode_cell({ r: summaryRow, c: 7 })]  = {
    t: "n",
    f: `ROUNDUP(SUM(H${hcFirst}:H${hcLast})/(${UTIL_CELL}/100*${STAFFED_CELL}*${invPerHour}),0)`,
    v: overallHCFallback,
    z: "0",
  };
  ws[XLSX.utils.encode_cell({ r: summaryRow, c: 8 })]  = strCell(
    `← ROUNDUP(SUM(HC interval) / (Utilisasi% × Staffed jam × ${invPerHour} interval/jam), 0)`,
  );

  ws["!ref"] = XLSX.utils.encode_range({ r: 0, c: 0 }, { r: summaryRow, c: 11 });

  // Column widths
  ws["!cols"] = [
    { wch: 20 }, { wch: 10 }, { wch: 28 }, { wch: 14 },
    { wch: 10 }, { wch: 14 }, { wch: 12 }, { wch: 12 },
    { wch: 44 }, { wch: 10 }, { wch: 12 }, { wch: 12 },
  ];

  return ws;
}

// ── Sheet 2: Parameters reference ─────────────────────────────────────────────

function buildParamsSheet(params: ChannelExportParams): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {};
  const iv = params.intervals[0];
  if (!iv) return ws;

  const rows: [string, string | number][] = [
    ["TransForce WFM — Export Parameters", ""],
    ["", ""],
    ["Channel",          params.channelName],
    ["Date",             params.date],
    ["Intervals",        params.intervals.length],
    ["", ""],
    ["KPI Parameters",   ""],
    ["AHT (sec)",        iv.AHT_sec],
    ["Interval (sec)",   iv.interval_sec],
    ["Target SL",        iv.targetSL],
    ["SLA Threshold (sec)", iv.threshold_sec],
    ["Shrinkage (%)",    iv.shrinkagePct],
    ["", ""],
    ["Formula Used",     "=HC_ErlangC(volume, AHT_sec, interval_sec, targetSL, threshold_sec, shrinkagePct)"],
    ["", ""],
    ["Erlang C Functions Available", ""],
    ["HC_ErlangC",           "Final HC including shrinkage"],
    ["HC_ErlangC_Raw",       "Raw HC before shrinkage"],
    ["HC_ServiceLevel",      "Achieved Service Level for N agents"],
    ["HC_ErlangA",           "Traffic intensity (Erlangs)"],
    ["HC_Occupancy",         "Agent occupancy ratio"],
  ];

  rows.forEach(([k, v], i) => {
    ws[XLSX.utils.encode_cell({ r: i, c: 0 })] = strCell(String(k));
    ws[XLSX.utils.encode_cell({ r: i, c: 1 })] = typeof v === "number" ? numCell(v) : strCell(String(v));
  });

  ws["!ref"] = XLSX.utils.encode_range({ r: 0, c: 0 }, { r: rows.length, c: 1 });
  ws["!cols"] = [{ wch: 28 }, { wch: 50 }];
  return ws;
}

// ── Sheet 3: VBA source code ──────────────────────────────────────────────────

export function buildVBACodeSheet(): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {};

  const instructions = [
    "VBA ERLANG C — SUDAH TERTANAM OTOMATIS",
    "",
    "Modul VBA ErlangC_WFM sudah dikompilasi dan disematkan langsung ke dalam file ini.",
    "Tidak perlu install manual lewat Alt+F11.",
    "",
    "CARA MENGAKTIFKAN:",
    "1. Buka file .xlsm ini di Excel",
    "2. Klik [Enable Content] / [Enable Macros] jika ada prompt",
    "3. Formula =HC_ErlangC(...) akan langsung aktif",
    "",
    "Jika formula masih menampilkan #NAME? (jarang terjadi):",
    "   a. Tutup dan buka kembali file",
    "   b. Pastikan klik Enable Macros saat diminta",
    "   c. Sebagai alternatif: Alt+F11 → Insert → Module → paste kode VBA di bawah",
    "",
    "Formula yang tersedia:",
    "=HC_ErlangC(volume, AHT_sec, interval_sec, targetSL, threshold_sec, shrinkagePct)",
    "=HC_ErlangC_Raw(volume, AHT_sec, interval_sec, targetSL, threshold_sec)",
    "=HC_ServiceLevel(agents, volume, AHT_sec, interval_sec, threshold_sec)",
    "=HC_ErlangA(volume, AHT_sec, interval_sec)",
    "=HC_Occupancy(agents, volume, AHT_sec, interval_sec)",
    "",
    "====== KODE VBA REFERENSI (sudah tertanam, tidak perlu di-paste) ======",
    "",
  ];

  const allLines = [
    ...instructions,
    ...ERLANG_VBA_SOURCE.split("\n"),
  ];

  allLines.forEach((line, i) => {
    ws[XLSX.utils.encode_cell({ r: i, c: 0 })] = strCell(line);
  });

  ws["!ref"] = XLSX.utils.encode_range({ r: 0, c: 0 }, { r: allLines.length, c: 0 });
  ws["!cols"] = [{ wch: 120 }];
  return ws;
}

/** Embeds the pre-compiled VBA binary into an existing workbook. */
export function embedVBAToWorkbook(wb: XLSX.WorkBook): void {
  (wb as any).vbaraw = b64ToUint8Array(VBA_PROJECT_BIN_B64);
}

// ── Main export function ──────────────────────────────────────────────────────

/**
 * Export HC heatmap as .xlsm with Erlang C VBA formulas.
 * Each HC cell contains =HC_ErlangC(...) formula.
 * The pre-compiled VBA module is embedded via wb.vbaraw — users only need
 * to click "Enable Macros" when opening; no manual Alt+F11 paste required.
 */
export function exportErlangCXLSM(
  params: ChannelExportParams,
  options: ExportOptions = {},
): void {
  const wb = XLSX.utils.book_new();

  // Sheet 1 — HC heatmap with formula cells
  const heatmapWS = buildHeatmapSheet(params);
  XLSX.utils.book_append_sheet(wb, heatmapWS, "HC Heatmap");

  // Sheet 2 — Parameters used
  const paramsWS = buildParamsSheet(params);
  XLSX.utils.book_append_sheet(wb, paramsWS, "Parameters");

  // Sheet 3 — VBA source for manual install
  const vbaWS = buildVBACodeSheet();
  XLSX.utils.book_append_sheet(wb, vbaWS, "VBA Code");

  // Workbook metadata
  wb.Props = {
    Title:   options.title   ?? `HC Erlang C — ${params.channelName}`,
    Author:  options.author  ?? "TransForce WFM",
    Subject: "HC Requirement Calculation — Erlang C Formula",
    Keywords: "WFM, Erlang C, Headcount, Contact Center",
    CreatedDate: new Date(),
  };

  // Embed the pre-compiled VBA binary so Excel loads the functions on open.
  (wb as any).vbaraw = b64ToUint8Array(VBA_PROJECT_BIN_B64);

  const wbout = XLSX.write(wb, {
    bookType: "xlsm",
    bookVBA:  true,
    type:     "array",
  });

  // Trigger download
  const blob = new Blob([wbout], {
    type: "application/vnd.ms-excel.sheet.macroEnabled.12",
  });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = `HC_ErlangC_${params.channelName.replace(/\s+/g, "_")}_${params.date}.xlsm`;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Template export (per-interval, user fills volume) ────────────────────────

export interface TemplateParams {
  channelName:    string;
  intervalMin:    15 | 30 | 60;
  opsStartHour:   number;
  opsEndHour:     number;
  AHT_sec:        number;
  targetSL:       number;          // 0–1
  threshold_sec:  number;
  shrinkagePct:   number;
  /** Optional per-hour effective shrinkage % (index = hour 0-23). When provided
   *  (e.g. dashboard's "shrinkage break" concentrates shrinkage on certain hours),
   *  each interval row gets its own literal shrinkage value instead of sharing $B$7. */
  shrinkagePctByHour?: number[];
  concurrent:     number;
  utilization?:   number;          // %, e.g. 85 for 85%
  staffedTimeHours?: number;       // agent shift hours per day, e.g. 8
  date?:          string;
  /** If provided, volume column B is pre-filled (actual data from calculation/CSV) */
  prefilledVolumes?: number[];
  /** Pre-computed HC values to use as fallback 'v' property in formula cells */
  prefilledHC?: number[];
}

/**
 * Generates an XLSM template workbook.
 * Volume column is left empty for the user to fill.
 * All HC / SL / Erlang A cells contain live =HC_ErlangC(...) formulas.
 * The VBA module is referenced via the "VBA Code" sheet.
 */
export function exportErlangCTemplate(p: TemplateParams): void {
  const wb = XLSX.utils.book_new();

  // ── Sheet 1: Interval template ──────────────────────────────────────────────
  const ws: XLSX.WorkSheet = {};
  const intervalSec = p.intervalMin * 60;

  // ── Parameter block (rows 1-8) ──────────────────────────────────────────────
  const configRows: [string, string | number, string][] = [
    ["Channel",             p.channelName,  ""],
    ["Date",                p.date ?? new Date().toISOString().slice(0,10), ""],
    ["AHT (seconds)",       p.AHT_sec,      "← detik, mis. 240 untuk 4 menit"],
    ["Interval (seconds)",  intervalSec,    `← ${p.intervalMin} menit`],
    ["Target SL",           p.targetSL,     "← 0.80 = 80%"],
    ["SLA Threshold (sec)", p.threshold_sec,"← detik, mis. 20 untuk '80% in 20s'"],
    ["Shrinkage (%)",       p.shrinkagePct,
        p.shrinkagePctByHour
          ? "← rata-rata; tiap interval punya nilai sendiri (lihat kolom 'Shrinkage %')"
          : "← persen, mis. 25 untuk 25%"],
    ["Concurrent",          p.concurrent,   "← 1 untuk Voice, 3+ untuk Chat/WA"],
    ["Utilisasi (%)",       p.utilization ?? 85,
                                            "← persen utilisasi agent, mis. 85 untuk 85%"],
    ["Staffed Time (jam)",  p.staffedTimeHours ?? 9,
                                            "← jam kerja efektif per agent per shift, mis. 9"],
  ];
  configRows.forEach(([k, v, note], i) => {
    ws[XLSX.utils.encode_cell({ r: i, c: 0 })] = strCell(k);
    ws[XLSX.utils.encode_cell({ r: i, c: 1 })] = typeof v === "number" ? numCell(v) : strCell(String(v));
    ws[XLSX.utils.encode_cell({ r: i, c: 2 })] = strCell(note);
  });

  // Blank separator row
  const HEADER_ROW = 12; // 0-based (was 10, +2 for Utilisasi and Staffed Time rows)

  // ── Column headers (row 13 in Excel) ────────────────────────────────────────
  const headers = [
    "Interval",
    "Volume ← ISI DI SINI",
    "AHT (sec)",
    "Interval (sec)",
    "Target SL",
    "Threshold (sec)",
    "Shrinkage %",
    "HC Required (formula)",
    "HC Raw (no shrinkage)",
    "Erlang A",
    "Occupancy",
    "Achieved SL",
  ];
  headers.forEach((h, ci) => {
    ws[XLSX.utils.encode_cell({ r: HEADER_ROW, c: ci })] = headerCell(h);
  });

  // ── Data rows ────────────────────────────────────────────────────────────────
  const DATA_START = HEADER_ROW + 1;
  const totalIntervals = Math.round(
    ((p.opsEndHour - p.opsStartHour) * 60) / p.intervalMin
  );

  // Named-range short-hand for the parameter cells (row+col, 1-based Excel refs)
  // AHT=B3, interval=B4, SL=B5, thresh=B6, shrink=B7, concurrent=B8, util=B9, staffed=B10
  const P_AHT     = "$B$3";
  const P_INTV    = "$B$4";
  const P_SL      = "$B$5";
  const P_THRESH  = "$B$6";
  const P_SHRINK  = "$B$7";
  const P_UTIL    = "$B$9";   // Utilisasi (%)
  const P_STAFFED = "$B$10";  // Staffed Time (jam)

  for (let i = 0; i < totalIntervals; i++) {
    const r = DATA_START + i;
    const excelRow = r + 1;  // 1-based

    // Interval time label
    const totalMinutes = p.opsStartHour * 60 + i * p.intervalMin;
    const hh = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
    const mm = String(totalMinutes % 60).padStart(2, "0");
    ws[XLSX.utils.encode_cell({ r, c: 0 })] = strCell(`${hh}:${mm}`);

    // Volume — pre-filled from actual data if available, else empty for user to fill
    const vol = p.prefilledVolumes?.[i] ?? 0;
    ws[XLSX.utils.encode_cell({ r, c: 1 })] = { t: "n", v: vol, z: "0" };

    // Fixed params (reference config block)
    const volRef = `B${excelRow}`;
    ws[XLSX.utils.encode_cell({ r, c: 2 })] = { t: "n", f: P_AHT,    v: p.AHT_sec };
    ws[XLSX.utils.encode_cell({ r, c: 3 })] = { t: "n", f: P_INTV,   v: intervalSec };
    ws[XLSX.utils.encode_cell({ r, c: 4 })] = { t: "n", f: P_SL,     v: p.targetSL, z: "0.00%" };
    ws[XLSX.utils.encode_cell({ r, c: 5 })] = { t: "n", f: P_THRESH, v: p.threshold_sec };
    // Shrinkage: literal per-interval value when dashboard supplies per-hour rates
    // (e.g. "shrinkage break" concentrates shrinkage on certain hours), else shared $B$7.
    const rowHour = p.opsStartHour + Math.floor((i * p.intervalMin) / 60);
    if (p.shrinkagePctByHour) {
      const rowShrink = p.shrinkagePctByHour[rowHour] ?? p.shrinkagePct;
      ws[XLSX.utils.encode_cell({ r, c: 6 })] = { t: "n", v: +rowShrink.toFixed(2), z: "0.00" };
    } else {
      ws[XLSX.utils.encode_cell({ r, c: 6 })] = { t: "n", f: P_SHRINK, v: p.shrinkagePct };
    }

    const C = `C${excelRow}`, D = `D${excelRow}`;
    const E = `E${excelRow}`, F = `F${excelRow}`, G = `G${excelRow}`;
    const H = `H${excelRow}`;

    // HC Required = HC_ErlangC(volume, AHT_sec, interval_sec, targetSL, threshold_sec, shrinkage%)
    const hcFallback = p.prefilledHC?.[i] ?? 0;
    ws[XLSX.utils.encode_cell({ r, c: 7 })] = hcCell(
      `IF(${volRef}=0,0,HC_ErlangC(${volRef},${C},${D},${E},${F},${G}))`,
      hcFallback,
    );
    // HC Raw (no shrinkage)
    ws[XLSX.utils.encode_cell({ r, c: 8 })] = hcCell(
      `IF(${volRef}=0,0,HC_ErlangC_Raw(${volRef},${C},${D},${E},${F}))`,
      0,
    );
    // Erlang A
    ws[XLSX.utils.encode_cell({ r, c: 9 })] = hcCell(
      `IF(${volRef}=0,0,HC_ErlangA(${volRef},${C},${D}))`,
      0,
    );
    // Occupancy
    ws[XLSX.utils.encode_cell({ r, c: 10 })] = hcCell(
      `IF(${H}=0,0,HC_Occupancy(${H},${volRef},${C},${D}))`,
      0,
    );
    // Achieved SL
    ws[XLSX.utils.encode_cell({ r, c: 11 })] = hcCell(
      `IF(${H}=0,0,HC_ServiceLevel(${H},${volRef},${C},${D},${F}))`,
      0,
    );
  }

  // ── Overall HC summary row ────────────────────────────────────────────────
  // =ROUNDUP(SUM(HC intervals) / (util_fraction × staffed_intervals), 0)
  // staffed_intervals = staffed_hours × 3600 / interval_sec
  const lastDataRow0   = DATA_START + totalIntervals - 1;  // 0-indexed
  const summaryRow0    = lastDataRow0 + 2;                  // 0-indexed (1 blank gap)
  const hcFirstExcel   = DATA_START + 1;                    // 1-based Excel row
  const hcLastExcel    = DATA_START + totalIntervals;       // 1-based Excel row
  const invPerHourTmpl = 3600 / intervalSec;                // interval slots per hour

  // Fallback JS value
  const totalHCFallback = (p.prefilledHC ?? []).reduce((s, v) => s + v, 0);
  const utilFracTmpl    = (p.utilization ?? 85) / 100;
  const staffedHrsTmpl  = p.staffedTimeHours ?? 9;
  const overallFallback = Math.ceil(
    totalHCFallback / (utilFracTmpl * staffedHrsTmpl * invPerHourTmpl),
  );

  ws[XLSX.utils.encode_cell({ r: summaryRow0, c: 0 })] = strCell("HC Overall Required");
  ws[XLSX.utils.encode_cell({ r: summaryRow0, c: 7 })] = {
    t: "n",
    f: `ROUNDUP(SUM(H${hcFirstExcel}:H${hcLastExcel})/(${P_UTIL}/100*${P_STAFFED}*${invPerHourTmpl}),0)`,
    v: isFinite(overallFallback) ? overallFallback : 0,
    z: "0",
  };
  ws[XLSX.utils.encode_cell({ r: summaryRow0, c: 8 })] = strCell(
    `← ROUNDUP(SUM(HC interval) / (Utilisasi% × Staffed jam × ${invPerHourTmpl} slot/jam), 0)`,
  );

  ws["!ref"] = XLSX.utils.encode_range(
    { r: 0, c: 0 },
    { r: summaryRow0, c: 11 },
  );
  ws["!cols"] = [
    { wch: 20 }, { wch: 18 }, { wch: 10 }, { wch: 14 },
    { wch: 10 }, { wch: 14 }, { wch: 12 }, { wch: 20 },
    { wch: 44 }, { wch: 10 }, { wch: 10 }, { wch: 12 },
  ];

  XLSX.utils.book_append_sheet(wb, ws, "HC Intervals");

  // ── Sheet 2: VBA source ────────────────────────────────────────────────────
  const vbaWS = buildVBACodeSheet();
  XLSX.utils.book_append_sheet(wb, vbaWS, "VBA Code");

  // ── Sheet 3: Quick guide ───────────────────────────────────────────────────
  const guideWS: XLSX.WorkSheet = {};
  const guide = [
    `PANDUAN PENGGUNAAN — HC Template Erlang C`,
    ``,
    `LANGKAH 1: Install VBA (sekali saja)`,
    `  1. Buka file ini di Excel → klik "Enable Macros"`,
    `  2. Jika formula #NAME? muncul → buka sheet "VBA Code"`,
    `     → salin semua kode → Alt+F11 → Insert Module → Paste → Ctrl+S`,
    ``,
    `LANGKAH 2: Volume`,
    p.prefilledVolumes?.length
      ? `  • Kolom B (Volume) sudah terisi dari hasil kalkulasi / data CSV aktual`
      : `  • Pergi ke sheet "HC Intervals"`,
    p.prefilledVolumes?.length
      ? `  • Kolom H (HC Required) langsung terhitung dari formula =HC_ErlangC(...)`
      : `  • Kolom B (Volume) → isi jumlah kontak per interval`,
    p.prefilledVolumes?.length
      ? `  • Modifikasi kolom B untuk simulasi skenario berbeda`
      : `  • Kolom H (HC Required) otomatis hitung menggunakan =HC_ErlangC(...)`,
    ``,
    `LANGKAH 3: Sesuaikan Parameter`,
    `  • Edit sel B3..B10 di sheet "HC Intervals" untuk ubah AHT, SLA, Utilisasi, dll`,
    `  • Semua formula akan otomatis recalculate`,
    ``,
    `LANGKAH 4: HC Overall`,
    `  • Baris terakhir sheet "HC Intervals" menampilkan HC Overall Required`,
    `  • Formula: =ROUNDUP(SUM(HC interval) / (Utilisasi% × Staffed jam × slot/jam), 0)`,
    `  • Sesuaikan B9 (Utilisasi %) dan B10 (Staffed Time jam) sesuai kondisi`,
    ``,
    `FORMULA ERLANG C YANG DIGUNAKAN:`,
    `  =HC_ErlangC(volume, AHT_sec, interval_sec, targetSL, threshold_sec, shrinkage%)`,
    ``,
    `  Contoh: =HC_ErlangC(120, 240, 1800, 0.8, 20, 25)`,
    `  → 120 kontak / 30 menit, AHT 4 menit, target 80% dalam 20 detik, shrinkage 25%`,
    ``,
    `PARAMETER SAAT INI:`,
    `  Channel        : ${p.channelName}`,
    `  AHT            : ${p.AHT_sec} detik`,
    `  Interval       : ${p.intervalMin} menit (${intervalSec} detik)`,
    `  Target SL      : ${Math.round(p.targetSL * 100)}%`,
    `  Threshold      : ${p.threshold_sec} detik`,
    `  Shrinkage      : ${p.shrinkagePct}%`,
    `  Utilisasi      : ${p.utilization ?? 85}%`,
    `  Staffed Time   : ${p.staffedTimeHours ?? 9} jam`,
    `  Ops Hours      : ${p.opsStartHour}:00 – ${p.opsEndHour}:00`,
    `  Total Intervals: ${totalIntervals}`,
    ``,
    `Generated by TransForce WFM — ${new Date().toLocaleDateString("id-ID")}`,
  ];
  guide.forEach((line, i) => {
    guideWS[XLSX.utils.encode_cell({ r: i, c: 0 })] = strCell(line);
  });
  guideWS["!ref"] = XLSX.utils.encode_range({ r: 0, c: 0 }, { r: guide.length, c: 0 });
  guideWS["!cols"] = [{ wch: 100 }];
  XLSX.utils.book_append_sheet(wb, guideWS, "Panduan");

  // ── Write XLSM ────────────────────────────────────────────────────────────
  wb.Props = {
    Title:   `HC Erlang C Template — ${p.channelName}`,
    Author:  "TransForce WFM",
    Subject: "Erlang C Staffing Template",
    CreatedDate: new Date(),
  };

  (wb as any).vbaraw = b64ToUint8Array(VBA_PROJECT_BIN_B64);

  const wbout = XLSX.write(wb, { bookType: "xlsm", bookVBA: true, type: "array" });
  const blob  = new Blob([wbout], {
    type: "application/vnd.ms-excel.sheet.macroEnabled.12",
  });
  const url = URL.createObjectURL(blob);
  const a   = document.createElement("a");
  a.href    = url;
  a.download = `HC_ErlangC_Template_${p.channelName.replace(/\s+/g, "_")}.xlsm`;
  a.click();
  URL.revokeObjectURL(url);
}

// ── HC Interval Result export (full heatmap: all ops days × ops hours) ───────

export interface HeatmapResultExportParams {
  channelName:       string;
  date:              string;        // "YYYY-MM"
  hcMatrix:          number[][];    // hcMatrix[hour][dayIdx]
  volMatrix:         number[][];    // volMatrix[hour][dayIdx]
  dailySummary:      Array<{ day: number; dow: number; isOps: boolean }>;
  /** Jam operasional agent (mis. 8–22). Bila tersedia, baris yang diekspor
   *  persis rentang ini — selaras dengan "total interval = interval jam
   *  operasional agent" — bukan sekadar jam yang kebetulan punya data. */
  opsStartHour?:     number;
  opsEndHour?:       number;
  intervalLabels:    string[];      // e.g. ["08:00-09:00", ...]
  intervalMin:       number;        // 60 for hourly
  AHT_sec:           number;
  targetSL:          number;        // 0–1
  threshold_sec:     number;
  shrinkagePct:      number;        // 0–100
  /** Optional per-hour effective shrinkage % (index = hour 0-23). When provided
   *  (dashboard's "shrinkage break" concentrates shrinkage on certain hours),
   *  an extra "Shrinkage (%)" column is appended and each row's HC formula
   *  references its own value instead of the shared $B$7 cell. */
  shrinkagePctByHour?: number[];
  utilization?:      number;        // %, default 85
  staffedTimeHours?: number;        // hours, default 9
}

/**
 * Exports the HC Interval result table (heatmap) as .xlsm.
 * Layout: rows = ops intervals, columns = [Interval | D1 Vol | D1 HC | D2 Vol | D2 HC | ...]
 * Each HC cell has a live =HC_ErlangC(...) formula referencing the shared param block.
 * VBA binary is embedded so Excel loads the functions on open.
 */
export function exportHCIntervalResultXLSM(params: HeatmapResultExportParams): void {
  const wb = XLSX.utils.book_new();
  const ws: XLSX.WorkSheet = {};

  const intervalSec  = params.intervalMin * 60;
  const slotsPerHour = 3600 / intervalSec;

  // ── Parameter block — rows 1-10 (0-indexed 0-9), columns A-C ────────────
  // $B$3=AHT, $B$4=Interval, $B$5=TargetSL, $B$6=Threshold,
  // $B$7=Shrinkage, $B$8=Concurrent, $B$9=Utilisasi, $B$10=StaffedTime
  const configRows: [string, string | number, string][] = [
    ["Channel",             params.channelName, ""],
    ["Date",                params.date, ""],
    ["AHT (seconds)",       params.AHT_sec, "← detik"],
    ["Interval (seconds)",  intervalSec, `← ${params.intervalMin} menit`],
    ["Target SL",           params.targetSL, "← 0.80 = 80%"],
    ["SLA Threshold (sec)", params.threshold_sec, "← detik"],
    ["Shrinkage (%)",       params.shrinkagePct,
        params.shrinkagePctByHour
          ? "← rata-rata; tiap interval punya nilai sendiri (lihat kolom 'Shrinkage (%)')"
          : "← persen"],
    ["Concurrent",          1, "← referensi; AHT sudah disesuaikan"],
    ["Utilisasi (%)",       params.utilization ?? 85, "← persen utilisasi agent"],
    ["Staffed Time (jam)",  params.staffedTimeHours ?? 9, "← jam kerja efektif per shift"],
  ];
  configRows.forEach(([k, v, note], i) => {
    ws[XLSX.utils.encode_cell({ r: i, c: 0 })] = strCell(k);
    ws[XLSX.utils.encode_cell({ r: i, c: 1 })] = typeof v === "number" ? numCell(v) : strCell(String(v));
    ws[XLSX.utils.encode_cell({ r: i, c: 2 })] = strCell(note);
  });

  const P_AHT     = "$B$3";
  const P_INTV    = "$B$4";
  const P_SL      = "$B$5";
  const P_THRESH  = "$B$6";
  const P_SHRINK  = "$B$7";
  const P_UTIL    = "$B$9";
  const P_STAFFED = "$B$10";

  // ── Ops days and ops hours ────────────────────────────────────────────────
  const DOW_LABELS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  const opsDays = params.dailySummary
    .map((d, idx) => ({ ...d, idx }))
    .filter(d => d.isOps);

  const opsHours: Array<{ h: number; label: string }> = [];
  const hasOpsRange = params.opsStartHour != null && params.opsEndHour != null
    && params.opsEndHour > params.opsStartHour;
  for (let h = 0; h < 24; h++) {
    const inOpsRange = hasOpsRange
      ? (h >= params.opsStartHour! && h < params.opsEndHour!)
      : opsDays.some(
          d => (params.volMatrix[h]?.[d.idx] ?? 0) > 0 ||
               (params.hcMatrix[h]?.[d.idx] ?? 0) > 0,
        );
    if (inOpsRange) {
      opsHours.push({ h, label: params.intervalLabels[h] ?? `${String(h).padStart(2, "0")}:00` });
    }
  }

  // ── Headers — row 12 (0-indexed 11) ─────────────────────────────────────
  const HEADER_ROW = 11;
  const DATA_START = 12;

  // Optional per-hour shrinkage column, appended after all day Vol/HC columns —
  // lets each interval row reference its own shrinkage value instead of $B$7
  // (mirrors the dashboard's "shrinkage break" which concentrates shrinkage on certain hours).
  const hasPerHourShrink = Array.isArray(params.shrinkagePctByHour) && params.shrinkagePctByHour.length > 0;
  const shrinkColIdx = 1 + opsDays.length * 2;

  ws[XLSX.utils.encode_cell({ r: HEADER_ROW, c: 0 })] = headerCell("Interval");
  const mm = params.date.slice(5, 7);
  opsDays.forEach((d, di) => {
    const label = `${d.day}/${mm}(${DOW_LABELS[d.dow]})`;
    ws[XLSX.utils.encode_cell({ r: HEADER_ROW, c: 1 + di * 2 })] = headerCell(`${label} Vol`);
    ws[XLSX.utils.encode_cell({ r: HEADER_ROW, c: 2 + di * 2 })] = headerCell(`${label} HC`);
  });
  if (hasPerHourShrink) {
    ws[XLSX.utils.encode_cell({ r: HEADER_ROW, c: shrinkColIdx })] = headerCell("Shrinkage (%)");
  }

  // ── Data rows ─────────────────────────────────────────────────────────────
  opsHours.forEach(({ h, label }, ri) => {
    const rowIdx   = DATA_START + ri;
    const excelRow = rowIdx + 1;  // 1-based for formula refs

    ws[XLSX.utils.encode_cell({ r: rowIdx, c: 0 })] = strCell(label);

    let shrinkRef = P_SHRINK;
    if (hasPerHourShrink) {
      const rowShrink = params.shrinkagePctByHour![h] ?? params.shrinkagePct;
      ws[XLSX.utils.encode_cell({ r: rowIdx, c: shrinkColIdx })] = { t: "n", v: +rowShrink.toFixed(2), z: "0.00" };
      shrinkRef = `${XLSX.utils.encode_col(shrinkColIdx)}${excelRow}`;
    }

    opsDays.forEach((d, di) => {
      const volColIdx = 1 + di * 2;
      const hcColIdx  = 2 + di * 2;
      const vol        = params.volMatrix[h]?.[d.idx] ?? 0;
      const hcFallback = params.hcMatrix[h]?.[d.idx] ?? 0;

      ws[XLSX.utils.encode_cell({ r: rowIdx, c: volColIdx })] = { t: "n", v: vol, z: "0" };

      const volRef = `${XLSX.utils.encode_col(volColIdx)}${excelRow}`;
      ws[XLSX.utils.encode_cell({ r: rowIdx, c: hcColIdx })] = hcCell(
        `IF(${volRef}=0,0,HC_ErlangC(${volRef},${P_AHT},${P_INTV},${P_SL},${P_THRESH},${shrinkRef}))`,
        hcFallback,
      );
    });
  });

  // ── Summary rows (blank gap, then Peak HC/Hari, then FTE/Hari) ──────────
  const blankRowIdx   = DATA_START + opsHours.length;       // blank separator
  const peakRowIdx    = blankRowIdx + 1;
  const fteRowIdx     = blankRowIdx + 2;
  const hcFirstExcel  = DATA_START + 1;
  const hcLastExcel   = DATA_START + opsHours.length;

  ws[XLSX.utils.encode_cell({ r: peakRowIdx, c: 0 })] = strCell("Peak HC/Hari");
  ws[XLSX.utils.encode_cell({ r: fteRowIdx,  c: 0 })] = strCell("FTE/Hari");

  const utilFrac  = (params.utilization ?? 85) / 100;
  const staffedHr = params.staffedTimeHours ?? 9;

  opsDays.forEach((d, di) => {
    const hcColIdx    = 2 + di * 2;
    const hcColLetter = XLSX.utils.encode_col(hcColIdx);

    // Peak HC per day = MAX of HC column
    const peakHC = opsHours.reduce((mx, { h }) => Math.max(mx, params.hcMatrix[h]?.[d.idx] ?? 0), 0);
    ws[XLSX.utils.encode_cell({ r: peakRowIdx, c: hcColIdx })] = {
      t: "n",
      f: `MAX(${hcColLetter}${hcFirstExcel}:${hcColLetter}${hcLastExcel})`,
      v: peakHC,
      z: "0",
    };

    // FTE/Hari = ROUNDUP(SUM(HC) / (util% × staffed × slots_per_hour), 0)
    const sumHC    = opsHours.reduce((s, { h }) => s + (params.hcMatrix[h]?.[d.idx] ?? 0), 0);
    const fallback = isFinite(sumHC / (utilFrac * staffedHr * slotsPerHour))
      ? Math.ceil(sumHC / (utilFrac * staffedHr * slotsPerHour))
      : 0;
    ws[XLSX.utils.encode_cell({ r: fteRowIdx, c: hcColIdx })] = {
      t: "n",
      f: `ROUNDUP(SUM(${hcColLetter}${hcFirstExcel}:${hcColLetter}${hcLastExcel})/(${P_UTIL}/100*${P_STAFFED}*${slotsPerHour}),0)`,
      v: fallback,
      z: "0",
    };
  });

  // ── Sheet geometry ────────────────────────────────────────────────────────
  const totalCols = 1 + opsDays.length * 2 + (hasPerHourShrink ? 1 : 0);
  ws["!ref"] = XLSX.utils.encode_range(
    { r: 0,  c: 0 },
    { r: fteRowIdx, c: totalCols - 1 },
  );
  const colWidths: Array<{ wch: number }> = [{ wch: 16 }];
  opsDays.forEach(() => { colWidths.push({ wch: 7 }, { wch: 7 }); });
  if (hasPerHourShrink) colWidths.push({ wch: 12 });
  ws["!cols"] = colWidths;

  XLSX.utils.book_append_sheet(wb, ws, "HC Intervals");
  XLSX.utils.book_append_sheet(wb, buildVBACodeSheet(), "VBA Code");

  wb.Props = {
    Title:       `HC Interval Result — ${params.channelName} — ${params.date}`,
    Author:      "TransForce WFM",
    Subject:     "HC Interval Result Heatmap with Erlang C Formulas",
    CreatedDate: new Date(),
  };

  (wb as any).vbaraw = b64ToUint8Array(VBA_PROJECT_BIN_B64);

  const wbout = XLSX.write(wb, { bookType: "xlsm", bookVBA: true, type: "array" });
  const blob  = new Blob([wbout], { type: "application/vnd.ms-excel.sheet.macroEnabled.12" });
  const url   = URL.createObjectURL(blob);
  const a     = document.createElement("a");
  a.href      = url;
  a.download  = `HC_Interval_${params.channelName.replace(/\s+/g, "_")}_${params.date}.xlsm`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 100);
}

// ── Convenience: build ChannelExportParams from raw interval data ──────────────

export interface RawInterval {
  time:    string;
  volume:  number;
  hcValue: number;
}

// ── All-in-one heatmap export: 6 sheets in one .xlsm ─────────────────────────

export interface AllHeatmapsParams {
  sched:          any;          // schedule object from genSchedule
  simHcData:      any;          // HC interval data (hcMatrix, volMatrix, dailySummary)
  coverageChart:  any;          // coverageChart memo (gapMatrix, schedMatrix, dailySummary)
  channelLabel:   string;
  simMonth:       number;       // 1-12
  simYear:        number;
  AHT_sec:        number;
  targetSL:       number;       // 0–1 e.g. 0.8
  threshold_sec:  number;
  shrinkagePct:   number;       // 0–100 e.g. 25
  kpi?: {
    modeLabel:      string;     // "Erlang C" | "Workload Model"
    isChatOrAsync:  boolean;    // true → AHT efektif = AHT / Concurrent (Slots)
    concurrent:     number;
    opsDaysMonth:   number;     // Hari Ops (bulan)
    libnas:         number;
    cuti:           number;
    avgHourly:      number;     // Avg/Jam (Traffic A & Slots input)
    opsH:           number;     // Ops Jam/Hari
    effectiveDays:  number;     // Hari Kerja efektif (utk Rec HC monthly)
    opsPerWeekDays: number;     // Ops Hari/Minggu (utk Rec HC weekly)
    jamKerja:       number;     // Staffed Time (jam/shift)
    workDaysWeek:   number;     // Kerja Hari/Minggu agen
    trafficA:       number;     // Traffic A
    slots:          number;
    rawAgents:      number;     // Raw Agt
    finalAgents:    number;     // Incl Shrink
    ftePerDay:      number;     // FTE/Hari
    projSL:         number | null;   // 0-1
    occupancy:      number | null;   // 0-100
    recommendedHC:  number;     // Rec HC
    existingHC:     number;
    gap:            number;
    hcMinAvgMax?:   [number, number, number];
  };
}

/**
 * Exports all 5 heatmap tables into a single .xlsm workbook:
 *   Params | DistribVol | HC_Req | Roster | DistribAgt | Gap | VBACode
 *
 * HC_Req cells carry live =HC_ErlangC(...) formulas referencing DistribVol + Params.
 * Gap cells carry live =DistribAgt - HC_Req formulas.
 */
export function exportAllHeatmapsXLSM(p: AllHeatmapsParams): void {
  const { sched, simHcData, coverageChart, channelLabel, simMonth, simYear,
          AHT_sec, targetSL, threshold_sec, shrinkagePct } = p;
  if (!sched || !simHcData || !coverageChart) return;

  const { hcMatrix, volMatrix, dailySummary: ds } = simHcData as {
    hcMatrix: number[][];
    volMatrix: number[][];
    dailySummary: Array<{ day: number; dow: number; isOps: boolean }>;
  };
  const { schedMatrix } = coverageChart as {
    schedMatrix: number[][];
    gapMatrix:   (number | null)[][];
    dailySummary: Array<{ day: number; dow: number; isOps: boolean }>;
  };

  if (!hcMatrix || !volMatrix || !ds) return;

  const MONTHS_ID = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  const DOW_ID    = ['Min','Sen','Sel','Rab','Kam','Jum','Sab'];
  const monthLabel = `${MONTHS_ID[simMonth - 1]} ${simYear}`;
  const nDays      = ds.length;

  // Hours to show: any hour that has volume or scheduled agents
  const opsHours = Array.from({ length: 24 }, (_, h) => h).filter(h =>
    ds.some((_d, di) => schedMatrix[h]?.[di] > 0 || (hcMatrix[h]?.[di] ?? 0) > 0)
  );

  // ── Sheet names (no spaces → no quotes needed in formulas) ────────────────
  const SH_PAR = 'Params';
  const SH_VOL = 'DistribVol';
  const SH_HC  = 'HC_Req';
  const SH_RST = 'Roster';
  const SH_AGT = 'DistribAgt';
  const SH_GAP = 'Gap';
  const SH_VBA = 'VBACode';

  // Common heatmap layout offsets (0-based)
  // Row 0: title | Row 1: DOW | Row 2: dates | Row 3+: data
  const DATA_ROW = 3;  // first data row (0-based)
  const DATA_COL = 1;  // first day column (0-based); col 0 = interval label

  function hourLabel(h: number): string {
    return `${String(h).padStart(2,'0')}:00-${String((h+1)%24).padStart(2,'0')}:00`;
  }

  function s(v: string): XLSX.CellObject   { return { t: 's', v }; }
  function n(v: number, z = '0'): XLSX.CellObject { return { t: 'n', v, z }; }
  function fml(formula: string, fallback: number): XLSX.CellObject {
    return { t: 'n', f: formula, v: fallback, z: '0' };
  }
  function setRef(ws: XLSX.WorkSheet, r0: number, c0: number, r1: number, c1: number) {
    ws['!ref'] = XLSX.utils.encode_range({ r: r0, c: c0 }, { r: r1, c: c1 });
  }
  function addr(r: number, c: number) { return XLSX.utils.encode_cell({ r, c }); }
  function colLetter(c: number) { return XLSX.utils.encode_col(c); }

  // Build the 3 header rows shared by all heatmap sheets
  function buildHeatmapHeaders(ws: XLSX.WorkSheet, title: string) {
    ws[addr(0, 0)] = s(title);
    ws[addr(1, 0)] = s('Interval');
    ws[addr(2, 0)] = s(monthLabel);
    ds.forEach((d, di) => {
      ws[addr(1, DATA_COL + di)] = s(DOW_ID[d.dow]);
      ws[addr(2, DATA_COL + di)] = n(d.day);
    });
  }

  // ── 1. Params sheet ────────────────────────────────────────────────────────
  // Row indices (0-based):  0=Channel 1=Bulan 2=AHT 3=SL 4=Thresh 5=Shrink 6=Interval
  // Excel rows (1-based):   1        2       3     4    5         6       7
  function buildParamsWS(): XLSX.WorkSheet {
    const ws: XLSX.WorkSheet = {};
    const rows: [string, string | number][] = [
      ['Channel',           channelLabel],
      ['Bulan',             monthLabel],
      ['AHT (detik)',       AHT_sec],
      ['Target SL',         targetSL],
      ['Threshold (detik)', threshold_sec],
      ['Shrinkage (%)',     shrinkagePct],
      ['Interval (detik)',  3600],
      ['', ''],
      ['Formula HC Req',    '=HC_ErlangC(volume, AHT_sec, interval_sec, targetSL, threshold_sec, shrinkagePct)'],
      ['Aktifkan macro',    'Klik Enable Macros saat membuka file — VBA sudah tertanam otomatis'],
    ];
    rows.forEach(([k, v], ri) => {
      ws[addr(ri, 0)] = s(String(k));
      ws[addr(ri, 1)] = typeof v === 'number' ? n(v) : s(String(v));
    });
    ws['!ref']  = XLSX.utils.encode_range({ r:0, c:0 }, { r:rows.length-1, c:1 });
    ws['!cols'] = [{ wch: 20 }, { wch: 60 }];
    return ws;
  }

  // ── 2. DistribVol sheet ────────────────────────────────────────────────────
  function buildVolWS(): XLSX.WorkSheet {
    const ws: XLSX.WorkSheet = {};
    buildHeatmapHeaders(ws, `Distribusi Volume — ${channelLabel} — ${monthLabel}`);
    opsHours.forEach((h, hi) => {
      ws[addr(DATA_ROW + hi, 0)] = s(hourLabel(h));
      ds.forEach((_d, di) => {
        ws[addr(DATA_ROW + hi, DATA_COL + di)] = n(Math.round(volMatrix[h]?.[di] ?? 0));
      });
    });
    const footR = DATA_ROW + opsHours.length;
    ws[addr(footR, 0)] = s('Total Volume/Hari');
    ds.forEach((_d, di) => {
      const tot = opsHours.reduce((acc, h) => acc + (volMatrix[h]?.[di] ?? 0), 0);
      ws[addr(footR, DATA_COL + di)] = n(Math.round(tot));
    });
    setRef(ws, 0, 0, footR, DATA_COL + nDays - 1);
    ws['!cols'] = [{ wch: 16 }, ...Array(nDays).fill({ wch: 5 })];
    return ws;
  }

  // ── 3. HC_Req sheet ────────────────────────────────────────────────────────
  // Each HC cell = =IF(DistribVol!Bx>0, HC_ErlangC(DistribVol!Bx, Params!$B$3, Params!$B$7, Params!$B$4, Params!$B$5, Params!$B$6), 0)
  // Param absolute refs: AHT=$B$3 SL=$B$4 Thresh=$B$5 Shrink=$B$6 Interval=$B$7
  const P_AHT   = `${SH_PAR}!$B$3`;
  const P_SL    = `${SH_PAR}!$B$4`;
  const P_TRESH = `${SH_PAR}!$B$5`;
  const P_SHR   = `${SH_PAR}!$B$6`;
  const P_INTV  = `${SH_PAR}!$B$7`;

  function buildHCWS(): XLSX.WorkSheet {
    const ws: XLSX.WorkSheet = {};
    buildHeatmapHeaders(ws, `HC Requirement — ${channelLabel} — ${monthLabel}`);
    opsHours.forEach((h, hi) => {
      ws[addr(DATA_ROW + hi, 0)] = s(hourLabel(h));
      ds.forEach((_d, di) => {
        const excelRow = DATA_ROW + hi + 1;           // 1-based Excel row
        const col      = colLetter(DATA_COL + di);    // e.g. "B"
        const volRef   = `${SH_VOL}!${col}${excelRow}`;
        const formula  = `IF(${volRef}>0,HC_ErlangC(${volRef},${P_AHT},${P_INTV},${P_SL},${P_TRESH},${P_SHR}),0)`;
        ws[addr(DATA_ROW + hi, DATA_COL + di)] = fml(formula, hcMatrix[h]?.[di] ?? 0);
      });
    });
    const footR = DATA_ROW + opsHours.length;
    ws[addr(footR, 0)] = s('Puncak HC/Hari');
    ds.forEach((_d, di) => {
      const pk = Math.max(0, ...opsHours.map(h => hcMatrix[h]?.[di] ?? 0));
      ws[addr(footR, DATA_COL + di)] = n(pk);
    });
    setRef(ws, 0, 0, footR, DATA_COL + nDays - 1);
    ws['!cols'] = [{ wch: 16 }, ...Array(nDays).fill({ wch: 5 })];
    return ws;
  }

  // ── 4. Roster sheet ───────────────────────────────────────────────────────
  function buildRosterWS(): XLSX.WorkSheet {
    const ws: XLSX.WorkSheet = {};
    const cal  = sched.cal  as Array<{ day: number; dow: number; isOps: boolean }>;
    const rows = sched.rows as Array<{ id: number; code: string; cells: Record<number, string>; wd: number; off: number; cuti: number; lb: number }>;
    const nCal = cal.length;

    // Row 0: title
    ws[addr(0, 0)] = s(`Roster Shift — ${channelLabel} — ${monthLabel}`);
    // Row 1: column headers
    ws[addr(1, 0)] = s('Agen');
    ws[addr(1, 1)] = s('Shift');
    cal.forEach((d, di) => { ws[addr(1, 2 + di)] = s(DOW_ID[d.dow]); });
    ['WD','OFF','C','L'].forEach((lbl, i) => { ws[addr(1, 2 + nCal + i)] = s(lbl); });
    // Row 2: date numbers
    cal.forEach((d, di) => { ws[addr(2, 2 + di)] = n(d.day); });
    // Agent rows (all agents, not just first 25)
    rows.forEach((row, ri) => {
      ws[addr(3 + ri, 0)] = s(`Agent ${String(row.id).padStart(2,'0')}`);
      ws[addr(3 + ri, 1)] = s(row.code);
      cal.forEach((d, di) => { ws[addr(3 + ri, 2 + di)] = s(row.cells[d.day] ?? ''); });
      ws[addr(3 + ri, 2 + nCal + 0)] = n(row.wd);
      ws[addr(3 + ri, 2 + nCal + 1)] = n(row.off);
      ws[addr(3 + ri, 2 + nCal + 2)] = n(row.cuti);
      ws[addr(3 + ri, 2 + nCal + 3)] = n(row.lb);
    });
    // On-Floor summary row (one blank row gap)
    const floorR = 3 + rows.length + 1;
    ws[addr(floorR, 0)] = s('On-Floor');
    cal.forEach((d, di) => {
      const cov = sched.cov[d.day];
      if (cov) ws[addr(floorR, 2 + di)] = n(cov.n);
    });
    // Σ per shift rows
    const shiftCodes = ([...sched.shiftSet] as string[]).sort();
    shiftCodes.forEach((code, si) => {
      const shiftR = floorR + 1 + si;
      ws[addr(shiftR, 0)] = s(`Σ ${code}`);
      cal.forEach((d, di) => {
        const cnt = rows.filter(r => r.cells[d.day] === code).length;
        ws[addr(shiftR, 2 + di)] = n(cnt);
      });
    });
    const totalR = floorR + 1 + shiftCodes.length;
    setRef(ws, 0, 0, totalR, 2 + nCal + 3);
    ws['!cols'] = [{ wch: 12 }, { wch: 6 }, ...Array(nCal).fill({ wch: 5 }), ...Array(4).fill({ wch: 5 })];
    return ws;
  }

  // ── 5. DistribAgt sheet ───────────────────────────────────────────────────
  function buildAgtWS(): XLSX.WorkSheet {
    const ws: XLSX.WorkSheet = {};
    buildHeatmapHeaders(ws, `Distribusi Agent On-Floor — ${channelLabel} — ${monthLabel}`);
    opsHours.forEach((h, hi) => {
      ws[addr(DATA_ROW + hi, 0)] = s(hourLabel(h));
      ds.forEach((d, di) => {
        ws[addr(DATA_ROW + hi, DATA_COL + di)] = n(schedMatrix[h]?.[di] ?? 0);
      });
    });
    const footR = DATA_ROW + opsHours.length;
    ws[addr(footR, 0)] = s('Puncak On-Floor/Hari');
    ds.forEach((d, di) => {
      const pk = d.isOps ? Math.max(0, ...opsHours.map(h => schedMatrix[h]?.[di] ?? 0)) : 0;
      ws[addr(footR, DATA_COL + di)] = n(pk);
    });
    setRef(ws, 0, 0, footR, DATA_COL + nDays - 1);
    ws['!cols'] = [{ wch: 16 }, ...Array(nDays).fill({ wch: 5 })];
    return ws;
  }

  // ── 6. Gap sheet ──────────────────────────────────────────────────────────
  // Gap = Scheduled − Required; blank when both are 0 (non-ops interval)
  function buildGapWS(): XLSX.WorkSheet {
    const ws: XLSX.WorkSheet = {};
    buildHeatmapHeaders(ws, `Coverage Gap (Scheduled − Required) — ${channelLabel} — ${monthLabel}`);
    ws[addr(0, DATA_COL)] = s('Negatif = under-staffed | 0 = tepat | Positif = over-staffed');
    opsHours.forEach((h, hi) => {
      ws[addr(DATA_ROW + hi, 0)] = s(hourLabel(h));
      ds.forEach((_d, di) => {
        const excelRow = DATA_ROW + hi + 1;
        const col      = colLetter(DATA_COL + di);
        const agtRef   = `${SH_AGT}!${col}${excelRow}`;
        const hcRef    = `${SH_HC}!${col}${excelRow}`;
        // Blank when no HC requirement AND no scheduled agent (non-ops cell)
        const formula  = `IF(AND(${hcRef}=0,${agtRef}=0),"",${agtRef}-${hcRef})`;
        const gapVal   = coverageChart.gapMatrix[h]?.[di];
        ws[addr(DATA_ROW + hi, DATA_COL + di)] = fml(formula, gapVal ?? 0);
      });
    });
    const footR = DATA_ROW + opsHours.length;
    ws[addr(footR, 0)] = s('Total Under-staffed Intervals');
    ds.forEach((_d, di) => {
      const under = opsHours.filter(h => (coverageChart.gapMatrix[h]?.[di] ?? 0) < 0).length;
      ws[addr(footR, DATA_COL + di)] = n(under);
    });
    setRef(ws, 0, 0, footR, DATA_COL + nDays - 1);
    ws['!cols'] = [{ wch: 16 }, ...Array(nDays).fill({ wch: 5 })];
    return ws;
  }

  // ── 0. KPI_Parameter sheet — ringkasan card kalkulasi channel ─────────────
  // Sel hasil (Traffic A, Slots, Raw Agt, Incl Shrink, FTE/Hari, Rec HC, Gap)
  // memakai formula Excel aktif via VBA UDF HC_ErlangA/HC_ErlangC_Raw — formula
  // & referensi param IDENTIK dgn export per-channel "Export XLSM" (exportChannelXLSM),
  // hanya disusun vertikal utk satu bulan terpilih. "Workload Model" memakai
  // algoritma SLA-only yang identik dgn HC_ErlangC_Raw (lihat findSlotsNonVoice),
  // jadi satu set formula berlaku untuk kedua mode.
  function buildKpiWS(): XLSX.WorkSheet {
    const ws: XLSX.WorkSheet = {};
    const k = p.kpi;

    type Row = [string, XLSX.CellObject, string?];
    const rows: Row[] = [];
    const push = (label: string, cell: XLSX.CellObject, note?: string) => rows.push([label, cell, note]);
    const blank = () => rows.push(['', s('')]);
    // ref() mengacu pada baris terakhir yang baru di-push (rows.length === excel row, 1-based)
    const ref = (extra: number) => `B${rows.length + extra}`;

    push(`KPI Parameter — ${channelLabel} — ${monthLabel}`, s(''));
    blank();
    push('Channel', s(channelLabel));
    push('Bulan',   s(monthLabel));
    push('Mode',    s(k?.modeLabel ?? ''));
    blank();

    push('AHT (detik)',       n(AHT_sec),                 '← edit untuk recalculate formula');
    const B_AHT = ref(0);
    push('Target SL',         n(targetSL, '0.00%'),       '← 0.80 = 80%');
    const B_SL = ref(0);
    push('Threshold (detik)', n(threshold_sec),           '← detik');
    const B_THRESH = ref(0);
    push('Shrinkage (%)',     n(shrinkagePct),            '← persen');
    const B_SHRINK = ref(0);
    push('Concurrent',        n(k?.concurrent ?? 1),
      k?.isChatOrAsync ? '← Chat/Async: ikut menentukan AHT efektif utk Slots' : '← 1 untuk Voice');
    const B_CONC = ref(0);
    push('Staffed Time (jam)', n(k?.jamKerja ?? 8),       '← jam kerja per shift');
    const B_STAFFED = ref(0);
    push('Ops Jam/Hari',       n(k?.opsH ?? 0),           '← jam operasional/hari');
    const B_OPSJAM = ref(0);
    push('Ops Hari/Minggu',    n(k?.opsPerWeekDays ?? 7), '← hari operasional center/minggu');
    const B_OPSWK = ref(0);
    push('Kerja Hari/Minggu (Agen)', n(k?.workDaysWeek ?? 5), '← hari kerja agen/minggu');
    const B_WRKWK = ref(0);
    blank();

    push('Hari Ops (bulan)', n(k?.opsDaysMonth ?? 0));
    const B_HARIOPS = ref(0);
    push('Hari Kerja Efektif', n(k?.effectiveDays ?? 22));
    const B_HARIKERJA = ref(0);
    push('Libnas', n(k?.libnas ?? 0));
    push('Cuti',   n(k?.cuti ?? 0));
    blank();

    push('Avg Volume/Jam', n(+(k?.avgHourly ?? 0).toFixed(2), '0.00'));
    const B_AVG = ref(0);

    // AHT untuk Slots: Chat/Async pakai AHT/Concurrent (AHT efektif), Voice pakai AHT mentah —
    // sama seperti `ahtForSlots` di exportChannelXLSM.
    const ahtForSlots = k?.isChatOrAsync ? `(${B_AHT}/${B_CONC})` : B_AHT;

    push('Traffic A', { ...fml(`ROUND(HC_ErlangA(${B_AVG},${B_AHT},3600),4)`, +(k?.trafficA ?? 0).toFixed(4)), z: '0.0000' });

    push('Slots', fml(`HC_ErlangC_Raw(${B_AVG},${ahtForSlots},3600,${B_SL},${B_THRESH})`, k?.slots ?? k?.rawAgents ?? 0));
    const B_SLOTS = ref(0);

    push('Raw Agt', fml(`${B_SLOTS}`, k?.rawAgents ?? 0));
    const B_RAW = ref(0);

    push('Incl Shrink', fml(`ROUNDUP(${B_RAW}/(1-${B_SHRINK}/100),0)`, k?.finalAgents ?? 0));
    const B_INCL = ref(0);

    push('FTE/Hari', fml(`ROUNDUP(${B_RAW}*${B_OPSJAM}/(${B_STAFFED}*(1-${B_SHRINK}/100)),0)`, k?.ftePerDay ?? 0));
    const B_FTE = ref(0);

    // Proj SL% & Occupancy% — nilai statis dari card (algoritma dashboard memakai AHT_eff &
    // abandonment utk Voice, berbeda dari HC_ServiceLevel/HC_Occupancy VBA SLA-only).
    push('Proj SL (%)',  n(k?.projSL != null ? +(k.projSL * 100).toFixed(2) : 0));
    push('Occupancy (%)', n(k?.occupancy != null ? +k.occupancy.toFixed(2) : 0));
    blank();

    // Rec HC = MAX(monthly, weekly) — identik dgn formula kolom U exportChannelXLSM
    push('Rec HC', fml(
      `MAX(ROUNDUP(${B_RAW}*${B_OPSJAM}*${B_HARIOPS}/((1-${B_SHRINK}/100)*${B_HARIKERJA}*${B_STAFFED}),0),` +
      `ROUNDUP(${B_FTE}*${B_OPSWK}/${B_WRKWK},0))`,
      k?.recommendedHC ?? 0));
    const B_RECHC = ref(0);
    push('Existing HC', n(k?.existingHC ?? 0));
    const B_EXIST = ref(0);
    push('Gap', fml(`${B_RECHC}-${B_EXIST}`, k?.gap ?? 0));

    if (k?.hcMinAvgMax) {
      blank();
      push('Min/Avg/Max HC', s(`${k.hcMinAvgMax[0]}/${k.hcMinAvgMax[1]}/${k.hcMinAvgMax[2]}`));
    }

    rows.forEach(([key, cell, note], i) => {
      ws[addr(i, 0)] = s(key);
      ws[addr(i, 1)] = cell;
      if (note) ws[addr(i, 2)] = s(note);
    });
    ws['!ref']  = XLSX.utils.encode_range({ r: 0, c: 0 }, { r: rows.length - 1, c: 2 });
    ws['!cols'] = [{ wch: 22 }, { wch: 40 }, { wch: 50 }];
    return ws;
  }

  // ── Build workbook & download ─────────────────────────────────────────────
  const wb = XLSX.utils.book_new();
  (wb as any).vbaraw = b64ToUint8Array(VBA_PROJECT_BIN_B64);
  wb.Props = {
    Title:   `Simulasi Jadwal — ${channelLabel} — ${monthLabel}`,
    Author:  'TransForce WFM',
    Subject: 'Heatmap Export: Volume / HC Requirement / Roster / Agent Distribution / Gap',
    CreatedDate: new Date(),
  };

  if (p.kpi) XLSX.utils.book_append_sheet(wb, buildKpiWS(), 'KPI_Parameter');
  XLSX.utils.book_append_sheet(wb, buildParamsWS(),  SH_PAR);
  XLSX.utils.book_append_sheet(wb, buildVolWS(),     SH_VOL);
  XLSX.utils.book_append_sheet(wb, buildHCWS(),      SH_HC);
  XLSX.utils.book_append_sheet(wb, buildRosterWS(),  SH_RST);
  XLSX.utils.book_append_sheet(wb, buildAgtWS(),     SH_AGT);
  XLSX.utils.book_append_sheet(wb, buildGapWS(),     SH_GAP);
  XLSX.utils.book_append_sheet(wb, buildVBACodeSheet(), SH_VBA);

  const wbout = XLSX.write(wb, { bookType: 'xlsm', bookVBA: true, type: 'array' });
  const blob  = new Blob([wbout], { type: 'application/vnd.ms-excel.sheet.macroEnabled.12' });
  const url   = URL.createObjectURL(blob);
  const a     = document.createElement('a');
  a.href     = url;
  a.download = `SimulasiJadwal_${channelLabel.replace(/\s+/g,'_')}_${monthLabel.replace(/\s+/g,'_')}.xlsm`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 100);
}

export function buildExportParams(
  channelName: string,
  date: string,
  rawIntervals: RawInterval[],
  kpi: {
    AHT_sec:       number;
    interval_sec:  number;
    targetSL:      number;
    threshold_sec: number;
    shrinkagePct:  number;
  },
): ChannelExportParams {
  return {
    channelName,
    date,
    intervals: rawIntervals.map(iv => ({
      time:          iv.time,
      volume:        iv.volume,
      AHT_sec:       kpi.AHT_sec,
      interval_sec:  kpi.interval_sec,
      targetSL:      kpi.targetSL,
      threshold_sec: kpi.threshold_sec,
      shrinkagePct:  kpi.shrinkagePct,
      hcValue:       iv.hcValue,
    })),
  };
}
