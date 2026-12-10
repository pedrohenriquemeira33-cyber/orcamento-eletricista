// Catálogo inicial pré-cadastrado para eletricistas (editável pelo usuário)
window.DEFAULT_CATALOG = {
  services: [
    // Tomadas e Interruptores
    { id: 'srv-1', category: 'Tomadas e Interruptores', name: 'Instalação/troca de tomada simples ou dupla (10A/20A)', unit: 'ponto', price: 60 },
    { id: 'srv-2', category: 'Tomadas e Interruptores', name: 'Instalação/troca de interruptor simples ou paralelo', unit: 'ponto', price: 65 },
    { id: 'srv-3', category: 'Tomadas e Interruptores', name: 'Passagem de fiação e ponto novo de tomada', unit: 'ponto', price: 140 },
    { id: 'srv-4', category: 'Tomadas e Interruptores', name: 'Instalação de tomada 220V dedicada (forno/micro-ondas/air fryer)', unit: 'ponto', price: 180 },

    // Iluminação
    { id: 'srv-5', category: 'Iluminação', name: 'Instalação de luminária / plafon de LED', unit: 'un', price: 75 },
    { id: 'srv-6', category: 'Iluminação', name: 'Instalação de lustre ou pendente', unit: 'un', price: 150 },
    { id: 'srv-7', category: 'Iluminação', name: 'Instalação de spot embutido em gesso', unit: 'un', price: 55 },
    { id: 'srv-8', category: 'Iluminação', name: 'Instalação de fita de LED com fonte (por trecho)', unit: 'serviço', price: 160 },
    { id: 'srv-9', category: 'Iluminação', name: 'Instalação de refletor externo / sensor de presença', unit: 'un', price: 120 },

    // Chuveiros e Eletrodomésticos
    { id: 'srv-10', category: 'Chuveiros e Equipamentos', name: 'Instalação ou substituição de chuveiro elétrico', unit: 'un', price: 120 },
    { id: 'srv-11', category: 'Chuveiros e Equipamentos', name: 'Troca de resistência de chuveiro + revisão de conexões', unit: 'un', price: 90 },
    { id: 'srv-12', category: 'Chuveiros e Equipamentos', name: 'Circuito dedicado para chuveiro (fiação + disjuntor)', unit: 'circuito', price: 280 },
    { id: 'srv-13', category: 'Chuveiros e Equipamentos', name: 'Instalação de torneira elétrica', unit: 'un', price: 110 },
    { id: 'srv-14', category: 'Chuveiros e Equipamentos', name: 'Instalação de ventilador de teto', unit: 'un', price: 180 },
    { id: 'srv-15', category: 'Chuveiros e Equipamentos', name: 'Ponto elétrico dedicado para ar-condicionado (220V)', unit: 'circuito', price: 290 },
    { id: 'srv-16', category: 'Chuveiros e Equipamentos', name: 'Instalação de cooktop de indução / forno elétrico (circuito dedicado)', unit: 'circuito', price: 260 },

    // Quadro Elétrico e Proteção
    { id: 'srv-17', category: 'Quadro Elétrico e Proteção', name: 'Troca de disjuntor (monopolar / bipolar / tripolar)', unit: 'un', price: 90 },
    { id: 'srv-18', category: 'Quadro Elétrico e Proteção', name: 'Montagem / reforma de QDC residencial (até 12 disjuntores)', unit: 'serviço', price: 650 },
    { id: 'srv-19', category: 'Quadro Elétrico e Proteção', name: 'Montagem / reforma de QDC grande ou trifásico com barramento de cobre', unit: 'serviço', price: 1150 },
    { id: 'srv-20', category: 'Quadro Elétrico e Proteção', name: 'Instalação de IDR (DR) / DPS para proteção contra choques e surtos', unit: 'un', price: 160 },
    { id: 'srv-21', category: 'Quadro Elétrico e Proteção', name: 'Identificação, balanceamento e organização de circuitos no quadro', unit: 'serviço', price: 240 },
    { id: 'srv-22', category: 'Quadro Elétrico e Proteção', name: 'Instalação de aterramento com haste de cobre', unit: 'serviço', price: 320 },

    // Predial, Comercial e Infraestrutura
    { id: 'srv-29', category: 'Predial e Comercial', name: 'Instalação de eletrocalha / perfilado metálico aparente', unit: 'm', price: 65 },
    { id: 'srv-30', category: 'Predial e Comercial', name: 'Infraestrutura de eletroduto corrugado em laje / alvenaria', unit: 'ponto', price: 95 },
    { id: 'srv-31', category: 'Predial e Comercial', name: 'Instalação de painel de LED comercial (embutir / sobrepor)', unit: 'un', price: 85 },
    { id: 'srv-32', category: 'Predial e Comercial', name: 'Passagem de cabeamento alimentador (prumada / circuito trifásico)', unit: 'm', price: 28 },
    { id: 'srv-33', category: 'Predial e Comercial', name: 'Manutenção elétrica predial / comercial (hora técnica)', unit: 'hora', price: 120 },

    // Manutenção, Padrão e Obras
    { id: 'srv-23', category: 'Manutenção e Obras', name: 'Visita técnica / diagnóstico de curto-circuito ou fuga de corrente', unit: 'visita', price: 120 },
    { id: 'srv-24', category: 'Manutenção e Obras', name: 'Revisão elétrica preventiva residencial', unit: 'serviço', price: 250 },
    { id: 'srv-25', category: 'Manutenção e Obras', name: 'Troca completa de fiação antiga (por cômodo)', unit: 'cômodo', price: 450 },
    { id: 'srv-26', category: 'Manutenção e Obras', name: 'Instalação elétrica completa em obra (por ponto)', unit: 'ponto', price: 130 },
    { id: 'srv-27', category: 'Manutenção e Obras', name: 'Diária de mão de obra elétrica', unit: 'diária', price: 350 },
    { id: 'srv-28', category: 'Manutenção e Obras', name: 'Instalação de interfone / campainha / fechadura elétrica', unit: 'serviço', price: 180 }
  ],

  materials: [
    // Cabos e Fios
    { id: 'mat-1', category: 'Cabos e Fios', name: 'Cabo flexível 1,5mm² (iluminação)', unit: 'm', price: 2.2 },
    { id: 'mat-2', category: 'Cabos e Fios', name: 'Cabo flexível 2,5mm² (tomadas)', unit: 'm', price: 3.4 },
    { id: 'mat-3', category: 'Cabos e Fios', name: 'Cabo flexível 4,0mm²', unit: 'm', price: 5.5 },
    { id: 'mat-4', category: 'Cabos e Fios', name: 'Cabo flexível 6,0mm² (chuveiro / circuito forte)', unit: 'm', price: 8.2 },
    { id: 'mat-5', category: 'Cabos e Fios', name: 'Cabo flexível 10,0mm² (alimentação geral)', unit: 'm', price: 14.0 },

    // Proteção e Quadro
    { id: 'mat-6', category: 'Quadro e Proteção', name: 'Disjuntor DIN monopolar (10A / 16A / 20A / 25A)', unit: 'un', price: 18 },
    { id: 'mat-7', category: 'Quadro e Proteção', name: 'Disjuntor DIN bipolar (32A / 40A / 50A)', unit: 'un', price: 48 },
    { id: 'mat-8', category: 'Quadro e Proteção', name: 'Interruptor Diferencial Residual (DR) 40A 30mA', unit: 'un', price: 135 },
    { id: 'mat-9', category: 'Quadro e Proteção', name: 'Protetor contra surtos (DPS) Classe II 275V', unit: 'un', price: 55 },
    { id: 'mat-10', category: 'Quadro e Proteção', name: 'Quadro de distribuição embutir (12/16 disjuntores)', unit: 'un', price: 110 },
    { id: 'mat-11', category: 'Quadro e Proteção', name: 'Barramento pente / neutro / terra', unit: 'un', price: 38 },

    // Acabamentos e Conexões
    { id: 'mat-12', category: 'Acabamentos e Conexões', name: 'Conjunto tomada 10A ou 20A com placa 4x2', unit: 'un', price: 22 },
    { id: 'mat-13', category: 'Acabamentos e Conexões', name: 'Conjunto interruptor simples/paralelo com placa 4x2', unit: 'un', price: 20 },
    { id: 'mat-14', category: 'Acabamentos e Conexões', name: 'Conector de emenda rápida (tipo Wago 2/3 vias)', unit: 'un', price: 4.5 },
    { id: 'mat-15', category: 'Acabamentos e Conexões', name: 'Conector de porcelana / sindal para chuveiro', unit: 'un', price: 12 },
    { id: 'mat-16', category: 'Acabamentos e Conexões', name: 'Fita isolante 20m (alta qualidade)', unit: 'un', price: 14 },
    { id: 'mat-17', category: 'Acabamentos e Conexões', name: 'Fita isolante de autofusão', unit: 'un', price: 26 },
    { id: 'mat-18', category: 'Acabamentos e Conexões', name: 'Eletroduto corrugado reforçado laranja 25mm (laje)', unit: 'm', price: 4.2 },
    { id: 'mat-23', category: 'Acabamentos e Conexões', name: 'Eletrocalha metálica perfurada 100x50mm (barra 3m)', unit: 'un', price: 95 },
    { id: 'mat-24', category: 'Acabamentos e Conexões', name: 'Barramento de cobre / pente trifásico', unit: 'un', price: 85 },
    { id: 'mat-19', category: 'Acabamentos e Conexões', name: 'Caixa de passagem 4x2 PVC', unit: 'un', price: 3.5 },
    { id: 'mat-20', category: 'Acabamentos e Conexões', name: 'Canaleta plástica com fita dupla face (2m)', unit: 'un', price: 14 },
    { id: 'mat-21', category: 'Acabamentos e Conexões', name: 'Plafon LED 18W / 24W sobrepor ou embutir', unit: 'un', price: 35 },
    { id: 'mat-22', category: 'Acabamentos e Conexões', name: 'Haste de aterramento cobre 2,40m + conector', unit: 'un', price: 75 }
  ],

  quickNotes: [
    'Materiais elétricos por conta do cliente (salvo quando especificados na lista com valores).',
    'Serviço executado seguindo boas práticas e orientações da norma ABNT NBR 5410.',
    'Não estão inclusos serviços de alvenaria, gesso, marcenaria ou pintura após a instalação.',
    'Qualquer serviço adicional não listado neste orçamento será avaliado e combinado previamente.',
    'O local deverá estar desimpedido e com acesso livre ao quadro de energia no dia do serviço.',
    'Agendamento confirmado mediante aprovação deste orçamento.'
  ]
};
