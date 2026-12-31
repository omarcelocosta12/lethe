import java.nio.file.*;
import java.util.*;
import org.deidentifier.arx.*;
import org.deidentifier.arx.AttributeType.Hierarchy;
import org.deidentifier.arx.criteria.*;
import org.deidentifier.arx.metric.Metric;

/* Lado ARX da comparação. Lê o exemplo em TSV (nascimento, codigo_postal, sexo, diagnostico) e
   escreve o que o ARX conta. As hierarquias são construídas aqui, sem usar código do LETHE. */
public class CompararArx {
  static final String[] QI = {"nascimento", "codigo_postal", "sexo"};
  static final String SENSIVEL = "diagnostico";
  static final int[] NIVEIS = {4, 4, 2};

  static String[] niveisDe(int coluna, String v) {
    switch (coluna) {
      case 0: return new String[] {v, v.substring(0, 4), v.substring(0, 3) + "x", "*"};
      case 1: return new String[] {v, v.substring(0, 4), v.substring(0, 2), "*"};
      default: return new String[] {v, "*"};
    }
  }

  static Data dados(List<String[]> linhas) {
    Data d = Data.create();
    ((Data.DefaultData) d).add(QI[0], QI[1], QI[2], SENSIVEL);
    for (String[] l : linhas) ((Data.DefaultData) d).add(l);
    for (int c = 0; c < QI.length; c++) {
      Hierarchy.DefaultHierarchy h = Hierarchy.create();
      Set<String> vistos = new HashSet<>();
      for (String[] l : linhas) if (vistos.add(l[c])) h.add(niveisDe(c, l[c]));
      d.getDefinition().setAttributeType(QI[c], h);
    }
    d.getDefinition().setAttributeType(SENSIVEL, AttributeType.INSENSITIVE_ATTRIBUTE);
    return d;
  }

  static void fixar(Data d, int[] niveis) {
    for (int c = 0; c < QI.length; c++) {
      d.getDefinition().setMinimumGeneralization(QI[c], niveis[c]);
      d.getDefinition().setMaximumGeneralization(QI[c], niveis[c]);
    }
  }

  static ARXResult correr(Data d, ARXConfiguration c) throws Exception {
    return new ARXAnonymizer().anonymize(d, c);
  }

  /** Maior l para o qual o ARX aceita o ficheiro sem retirar nenhuma linha. */
  static int maiorL(List<String[]> linhas, int[] niveis) throws Exception {
    int maior = 0;
    for (int l = 1; l <= new HashSet<>(linhas.stream().map(x -> x[3]).toList()).size(); l++) {
      Data d = dados(linhas);
      d.getDefinition().setAttributeType(SENSIVEL, AttributeType.SENSITIVE_ATTRIBUTE);
      fixar(d, niveis);
      ARXConfiguration c = ARXConfiguration.create(0d);
      c.addPrivacyModel(new DistinctLDiversity(SENSIVEL, l));
      if (!correr(d, c).isResultAvailable()) break;
      maior = l;
    }
    return maior;
  }

  // O histograma do ARX vem em pares: tamanho do grupo, número de grupos.
  static int[] histograma(DataHandle h) {
    return h.getRiskEstimator(ARXPopulationModel.create(ARXPopulationModel.Region.EUROPE)).getEquivalenceClassModel().getHistogram();
  }

  /** Registos únicos quando quem ataca também sabe o diagnóstico. */
  static int unicasComSensivel(List<String[]> linhas, int[] niveis) throws Exception {
    Data d = dados(linhas);
    Hierarchy.DefaultHierarchy h = Hierarchy.create();
    linhas.stream().map(l -> l[3]).distinct().forEach(v -> h.add(v));
    d.getDefinition().setAttributeType(SENSIVEL, h);
    fixar(d, niveis);
    ARXConfiguration c = ARXConfiguration.create(0d);
    c.addPrivacyModel(new KAnonymity(1));
    int[] pares = histograma(correr(d, c).getOutput(false));
    for (int i = 0; i < pares.length; i += 2) if (pares[i] == 1) return pares[i + 1];
    return 0;
  }

  static void contar(List<String[]> linhas, int[] niveis, int minimo) throws Exception {
    // Primeiro sem retirar linhas; só se o ARX recusar é que pode retirá-las. A ordem conta: com
    // supressão permitida, o ARX marca como retiradas as linhas que ficam com asterisco em tudo.
    // O ARX não aceita um limite de 100%: 0,9999 em 500 linhas deixa retirar até 499.
    DataHandle saida = null;
    for (double limite : new double[] {0d, 0.9999d}) {
      Data d = dados(linhas);
      fixar(d, niveis);
      ARXConfiguration c = ARXConfiguration.create(limite);
      c.addPrivacyModel(new KAnonymity(minimo));
      saida = correr(d, c).getOutput(false);
      if (saida != null) break;
    }
    List<String[]> ficam = new ArrayList<>();
    if (saida != null) for (int i = 0; i < saida.getNumRows(); i++) if (!saida.isSuppressed(i)) ficam.add(linhas.get(i));
    int k = 0, unicas = 0, pequenos = 0;
    if (!ficam.isEmpty()) {
      k = saida.getStatistics().getEquivalenceClassStatistics().getMinimalEquivalenceClassSize();
      int[] h = histograma(saida);
      for (int i = 0; i < h.length; i += 2) {
        if (h[i] == 1) unicas = h[i + 1];
        if (h[i] < 5) pequenos += h[i] * h[i + 1];
      }
    }
    int l = ficam.isEmpty() ? 0 : maiorL(ficam, niveis);
    int comSensivel = ficam.isEmpty() ? 0 : unicasComSensivel(ficam, niveis);
    System.out.println(String.join("\t", "C", niveis[0] + "," + niveis[1] + "," + niveis[2], "" + minimo,
        "" + ficam.size(), "" + unicas, "" + k, "" + pequenos, "" + l, "" + comSensivel));
  }

  static void melhor(List<String[]> linhas, String nome, Metric<?> metrica) throws Exception {
    Data d = dados(linhas);
    d.getDefinition().setAttributeType(SENSIVEL, AttributeType.SENSITIVE_ATTRIBUTE);
    ARXConfiguration c = ARXConfiguration.create(0.1d, metrica);
    c.addPrivacyModel(new KAnonymity(5));
    c.addPrivacyModel(new DistinctLDiversity(SENSIVEL, 2));
    ARXResult r = correr(d, c);
    ARXLattice.ARXNode n = r.getGlobalOptimum();
    int fora = r.getOutput(false).getStatistics().getEquivalenceClassStatistics().getNumberOfSuppressedRecords();
    System.out.println(String.join("\t", "O", nome, n.getGeneralization(QI[0]) + "," + n.getGeneralization(QI[1]) + "," + n.getGeneralization(QI[2]),
        "" + (linhas.size() - fora), "" + r.getOptimumFound()));
  }

  public static void main(String[] args) throws Exception {
    List<String[]> linhas = new ArrayList<>();
    for (String l : Files.readAllLines(Path.of(args[0]))) linhas.add(l.split("\t", -1));
    for (int a = 0; a < NIVEIS[0]; a++) for (int b = 0; b < NIVEIS[1]; b++) for (int s = 0; s < NIVEIS[2]; s++)
      for (int minimo : new int[] {1, 5}) contar(linhas, new int[] {a, b, s}, minimo);
    melhor(linhas, "Loss", Metric.createLossMetric());
    melhor(linhas, "Non-uniform entropy", Metric.createEntropyMetric());
    melhor(linhas, "Precision", Metric.createPrecisionMetric());
    melhor(linhas, "Discernibility", Metric.createDiscernabilityMetric());
    melhor(linhas, "Average class size", Metric.createAECSMetric());
  }
}
