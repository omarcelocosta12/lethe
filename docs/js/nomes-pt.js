/* LETHE — nomes próprios e apelidos frequentes em Portugal, incluindo os de quem cá vive vindo de fora.
   Lista escrita à mão para o LETHE, sem acentos e em minúsculas. Não vem de nenhum registo de pessoas. */
(function (global) {
  'use strict';

  const lista = (t) => new Set(t.trim().split(/\s+/));

  const PROPRIOS = lista(`
    abel abilio adalberto adelaide adelia adelina adelino ademar aderito adilson adolfo adriana adriano afonso agata agostinha
    agostinho aida airton albano alberta albertina albertino alberto albino alcides alcina alda aldina aldo alexandra alexandre
    alexandrina alfredo alice alicia alina aline almerinda altino alvaro alzira amadeu amalia amanda amandio amaro amelia
    americo amilcar ana anabela anacleto andre andrea andreia andressa andrey angela angelica angelina angelo anibal anita anna
    anselmo antero antonia antonieta antonina antonino antonio aparecida ariana ariel aristides arlete arlindo armanda armando armenio
    armindo arnaldo artur ascensao assuncao augusta augusto aurea aurelia aurelio aurora avelino barbara bartolomeu basilio beatriz
    belmira belmiro benedita benedito benjamim benvinda bernardete bernardina bernardino bernardo berta bianca braulio brenda
    breno bruna bruno caetana caetano caio camila camilo candida candido carina carla carlos carlota carmelinda carmen carmo
    carolina cassandra catarina catia cecilia celeste celestino celia celina celso cesar cesaltina claudemira claudia claudio
    clarice clarisse clara clementina clemente cleusa constanca constantino cremilde cristiana cristiane cristiano cristina
    cristovao custodia custodio dalila damiao daniel daniela danilo dario davi david debora deolinda deolindo diana dilma
    dina dinis diogo dirce djamila djalma domingas domingos donzilia doroteia duarte dulce edgar edite edmundo edna edson
    eduarda eduardo elena eliana eliane elias elisa elisabete elisio elizabete elsa elvira elza emanuel emanuela emilia emilio
    emma enzo erica erika ermelinda ernestina ernesto esmeralda estela ester estevao etelvina eugenia eugenio eulalia euclides
    eunice eurico eva evandro evaristo fabia fabiana fabiano fabio fabricio fatima faustino felicia feliciano felicidade felipe felisbela
    felisberto fernanda fernando fernao filipa filipe filomena flavia flavio floriano florinda francisca francisco frederica
    frederico gabriel gabriela gaspar geraldo germano gerson gil gilberto gilda gina giovana giovanna gisela giselle glaucia
    gloria goncalo graca gracinda graciete gregorio guida guilherme guilhermina guiomar gustavo helder helena helga helia helio heitor
    henrique henriqueta herculano heloisa hermano hermenegildo herminia herminio hilario hilda horacio hortensia hugo humberto
    iara idalia idalina igor ilda ilidio ines inacia inacio irene irina iris isa isabel isabela isadora isaias isaura ismael
    ivan ivo ivone izabel jacinta jacinto jaime jandira janaina janete jeronimo jessica joana joao joaquim joaquina joel jonas
    jonathan jordana jorge jose josefa josefina josue judite julia juliana julieta julio junior justina justino juvenal karina
    karla katia kelly kevin laercio lais lara larissa laura laurentina laurinda lauro lavinia leandro leila lenine leonardo leonel
    leonilde leonor leopoldina leopoldo leticia lia lidia ligia lilia liliana lina lino livia lizandra lorena lourdes lourenca
    lourenco luana lucas lucia luciana luciano lucilia lucilina lucinda lucio ludovina luis luisa luiz luiza lurdes luz luzia madalena
    mafalda magda maite manuel manuela mara marcela marcelino marcelo marcia marcio marco marcos margarida maria mariana
    mariano marilia marilene marina mario marisa marlene marta martim martinha martinho mateus matheus matias matilde
    maura mauricio mauro maximiano maximino mayara melissa mercedes micaela michele miguel milena milton mirela miriam moises monica
    murilo nadia narciso natacha natalia natalina nazare nelson nestor neuza nicolau nicole nilton nilza noemia norberto norma
    nuno octavio odete odilia ofelia olavo olga olimpia olinda olivia orlanda orlando oscar osvaldo otilia palmira pamela patricia
    patricio paula paulina paulino paulo pedro penelope perpetua piedade plinio priscila quiteria quiterio rafael rafaela raimundo
    ramiro raquel raul rebeca regina reginaldo reinaldo renata renato ricardo rita roberta roberto robson rodolfo rodrigo
    rogerio romana romeu romulo ronaldo roque rosa rosalia rosalina rosana rosangela rosaria rosario roselia rosinda ruben rubina rui
    rute sabina sabrina salome salvador samanta samara samuel sandra sandro santiago sara saul sebastiana sebastiao serafim sergio
    severino sidonio silas silvana silverio silvestre silvia silvina silvino silvio simao simone simplicio sofia solange sonia soraia
    suely susana suzana suzete tadeu taina tais tania tatiana telma telmo teodora teodoro teofilo teresa teresinha thais thiago
    tiago tomas tome ubaldo umbelina urbano ursula valdemar valdir valente valentim valentina valeria valter vanda vanessa vania
    vasco vera veronica vicente victor vinicius violeta virgilio virginia vitalina vitor vitoria viviana viviane vladimir
    wagner walter wanda wellington wesley william wilson xavier yara yasmin yolanda yuri zacarias zelia zeferino zenaide zita
    zulmira zulmiro
    aleksandr oleksandr oleksandra oleksiy oleg olena oksana olha iryna ihor ivanna kateryna lyudmila liudmyla mykola mykhailo
    mykhaylo nataliya nadiya petro roman ruslan serhiy serhii svitlana svetlana taras tetiana tetyana vasyl viktor viktoriya
    volodymyr yulia yuliya yuriy dmytro dmitri andriy anastasia bohdan halyna
    adrian andrei bogdan catalin cristian elenita florin gheorghe ioana ionut iulia mihai mihaela nicolae radu stefan vasile
    abdul abdullah ahmed ali amina aisha fatma fatoumata hassan hussein ibrahim ismail khadija mamadou mohamed mohammad mohammed
    muhammad mustafa omar ousmane rahim samir yusuf zainab aliu binta
    aarav aditi ajay amit anil anita arjun asha deepak gurpreet harpreet jasmeet kavita kiran lakshmi manpreet neha nisha pooja
    prakash priya rahul raj rajesh ravi sandeep sanjay sita suresh sunil sunita vijay vikram bikash dipak krishna ram
    chen jing li lin mei ming wei xiao yan ying
    emily james john joseph mary michael peter robert sarah thomas pierre jean marie claire nathalie hans klaus
    adama adao amilton anildo arlindo carlitos cesaria dulcineia edmilson elton emanuela euridice gilson helton ildo ivandro jair
    jandir janice jailson kelvin lenira leila mamadu nelida nilson osvaldina sanja sabino valdemiro zinha zezinho
  `);

  const APELIDOS = lista(`
    abrantes abreu afonso agostinho aguiar albuquerque alcantara aleixo alexandre alfaiate almada almeida alves alvim amado amador
    amaral amaro amorim andrade anjos antunes araujo arruda assis assuncao ataide avelar avila azevedo azenha bacelar baltazar
    baptista barata barbosa barradas barreira barreiros barreto barros barroso bastos batista belo bento bernardes bernardo bessa
    bettencourt bispo boavida bonifacio borges borralho botelho braga braganca branco brandao brito bruno cabral cabrita caetano
    caldas caldeira calado camacho camara campos canas canelas cardoso carmo carneiro carreira carrilho carvalho carvalhal casimiro
    castanheira castelo castro cavaco cerqueira cerejeira chagas chaves cid clemente coelho conceicao cordeiro correia cortes corte
    costa coutinho couto crespo cruz cunha custodio damasio dantas delgado dias dinis diniz diogo domingos domingues duarte dutra
    esteves estrela evangelista evora falcao faria farinha faustino feio feitosa felix fernandes ferraz ferreira ferro fidalgo
    figueira figueiredo filipe fiuza flores fonseca fontes fragoso fraga franca franco freire freitas frade frazao furtado gago galvao gama garcia garrido gaspar
    geraldes gil girao godinho gois gomes goncalves gonzaga gouveia graca gracio granja guedes guerra guerreiro guimaraes gusmao
    henriques inacio jacinto januario jardim jesus jorge justo lacerda ladeira lage lameira lança laranjeira leal leao leitao leite lemos lima lino lisboa
    lobato lobo lopes loureiro lourenco lucas luis luz macedo machado maciel madeira madureira magalhaes maia malheiro mansos marinho
    marques martins mascarenhas mata mateus matias matos mauricio medeiros meireles melo mello mendes mendonca menezes meneses
    mesquita miguel milheiro miranda monteiro morais moraes morgado moreira mota moura mourao moutinho moniz nabais narciso nascimento
    natividade neto neves nobre nogueira noronha novais nunes oliveira osorio ornelas pacheco pais paiva palma parente parreira
    pascoal passos patricio paulino paulo paz pedrosa pedroso peixoto penha pereira peres pessoa pestana picarra pimenta pimentel
    pinheiro pinho pinto pires pontes portela porto portugal prado prates prazeres proenca quaresma queiros queiroz quintas quintela rabelo rafael
    ramalho ramos raposo rebelo rego reis rendeiro resende ribeiro rocha rodrigues rolo romao roque rosa rosado rosario ruas ruivo sa sabino sacramento
    salazar saldanha sales salgado salgueiro salvador sampaio sanches santana santiago santos saraiva sardinha sarmento seabra seixas
    semedo sequeira serra serrano serrao severino silva silveira silvestre silvino simao simoes soares sobral sousa souza tavares
    teixeira teles telles temudo toledo tome torres trindade urbano vale valente valentim valerio varela vargas vasconcelos vaz veiga
    veloso ventura veríssimo verissimo vicente vidal viegas vieira vilar vilas vilela vilhena vinagre virtudes vital xavier zagalo
    bandeira barbieri bezerra cavalcanti cavalcante farias ferrari nogueirol queiroga quadros rezende teodoro vasques
    andrade delgado fortes gomes evora lopes monteiro pina semedo sanha djalo balde camara embalo mane mendy cassama baldé ca ie
    kovalenko kovalchuk shevchenko bondarenko tkachenko kravchenko melnyk boyko koval lysenko petrenko savchenko ivanov ivanova
    petrov popescu popa ionescu ionita munteanu rusu ciobanu
    patel singh kaur sharma kumar gurung thapa rai shrestha khan hossain islam rahman ahmed ali begum das gupta adhikari
    wang zhang chen zhou huang zhao smith johnson brown muller schmidt dubois
  `);

  // Palavras comuns, lugares ou marcas que também são nomes. Sozinhas não chegam.
  const AMBIGUOS = lista(`
    marco clara rosa luz gloria graca vitoria salvador santiago felicidade esperanca assuncao ascensao conceicao carmo lourdes
    nazare piedade perpetua violeta iris aurora estela regina norma roque gil justo justino romana romano roman domingos valente celeste candida
    candido clemente constanca mercedes urbano junior aparecida rosario benvinda ali li lin yan wei ming chen ram raj das mei
    gina lia dina lina mara isa eva florin jean mary sabino silvestre tome xavier custodia amaro severino narciso olinda angelica
    marina esmeralda augusta benedita granada emma aurea asha kiran sita elza cassandra jordana samara natalina narcisa faustino
  `);

  global.LetheNomes = { PROPRIOS, APELIDOS, AMBIGUOS };
})(typeof window !== 'undefined' ? window : globalThis);
