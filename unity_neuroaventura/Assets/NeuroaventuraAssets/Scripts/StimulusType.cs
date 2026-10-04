namespace Neuroaventura.WhaleLookout
{
    public enum StimulusType
    {
        Target,     // Ballena Jorobada - ¡Tocar! (Acierto si toca, Omisión si expira)
        NoGo,       // Ballena Falsa / Alerta - ¡No tocar! (Comisión si toca, Acierto Inhibitorio si expira)
        Distractor  // Aves, delfines, botes - Ignorar (Falso positivo si toca)
    }

    public enum TrialOutcome
    {
        Hit,                // Acierto a Target
        Omission,           // Omisión de Target
        CorrectRejection,   // Inhibición correcta de No-Go
        Commission,         // Fallo inhibitorio (tocó No-Go)
        DistractorTap,      // Tocó distractor
        Anticipation        // Toque antes de 150ms
    }
}
