import { describe, it, expect } from 'vitest';
import type {
  GraphiteDiagram,
  DiagramElement,
  NodeDefinition,
  EdgeDefinition,
  StyleBlock,
  SequenceAction,
  NoteDefinition,
  ERDEntity,
  ERDAttribute,
  ERDRelationship,
  ClassDefinition,
  ClassMember,
  ClassRelationship,
  VariableDefinition,
  MixinDefinition,
  ImportDefinition,
  C4Element,
  C4Boundary,
  GanttTask,
  GanttMilestone,
  MindMapNode
} from './ast';

describe('AST Types', () => {
  describe('GraphiteDiagram', () => {
    it('should accept valid diagram types', () => {
      const diagram: GraphiteDiagram = {
        type: 'flowchart',
        elements: []
      };
      expect(diagram.type).toBe('flowchart');

      const types: GraphiteDiagram['type'][] = ['flowchart', 'sequence', 'erd', 'class', 'state', 'c4', 'gantt', 'mindmap', 'net'];
      types.forEach(type => {
        const d: GraphiteDiagram = { type, elements: [] };
        expect(d.type).toBe(type);
      });
    });

    it('should allow elements array', () => {
      const diagram: GraphiteDiagram = {
        type: 'flowchart',
        elements: [
          { type: 'node', id: 'a' } as NodeDefinition,
          { type: 'edge', from: 'a', to: 'b' } as EdgeDefinition
        ]
      };
      expect(diagram.elements).toHaveLength(2);
    });
  });

  describe('NodeDefinition', () => {
    it('should create a valid node', () => {
      const node: NodeDefinition = {
        type: 'node',
        id: 'myNode',
        label: 'My Node',
        shape: 'box'
      };
      expect(node.type).toBe('node');
      expect(node.id).toBe('myNode');
      expect(node.label).toBe('My Node');
      expect(node.shape).toBe('box');
    });

    it('should allow properties', () => {
      const node: NodeDefinition = {
        type: 'node',
        id: 'styledNode',
        properties: {
          fill: '#ff0000',
          stroke: '#0000ff'
        }
      };
      expect(node.properties?.fill).toBe('#ff0000');
    });

    it('should allow children', () => {
      const node: NodeDefinition = {
        type: 'node',
        id: 'parent',
        children: [
          { type: 'node', id: 'child' } as NodeDefinition
        ]
      };
      expect(node.children).toHaveLength(1);
    });
  });

  describe('EdgeDefinition', () => {
    it('should create a valid edge', () => {
      const edge: EdgeDefinition = {
        type: 'edge',
        from: 'nodeA',
        to: 'nodeB',
        label: 'connects'
      };
      expect(edge.type).toBe('edge');
      expect(edge.from).toBe('nodeA');
      expect(edge.to).toBe('nodeB');
      expect(edge.label).toBe('connects');
    });

    it('should support all arrow types', () => {
      const arrowTypes: EdgeDefinition['arrowType'][] = ['->', '<--', '-->', '<->', 'o--', '--o', '||--o{'];
      arrowTypes.forEach(arrowType => {
        const edge: EdgeDefinition = { type: 'edge', from: 'a', to: 'b', arrowType };
        expect(edge.arrowType).toBe(arrowType);
      });
    });
  });

  describe('StyleBlock', () => {
    it('should create a valid style block', () => {
      const style: StyleBlock = {
        type: 'style',
        target: 'myNode',
        styles: {
          fill: 'red',
          stroke: 'blue'
        }
      };
      expect(style.type).toBe('style');
      expect(style.target).toBe('myNode');
      expect(style.styles.fill).toBe('red');
    });
  });

  describe('SequenceAction', () => {
    it('should create activate action', () => {
      const action: SequenceAction = {
        type: 'action',
        action: 'activate',
        target: 'bob'
      };
      expect(action.type).toBe('action');
      expect(action.action).toBe('activate');
      expect(action.target).toBe('bob');
    });

    it('should create deactivate action', () => {
      const action: SequenceAction = {
        type: 'action',
        action: 'deactivate',
        target: 'bob'
      };
      expect(action.action).toBe('deactivate');
    });
  });

  describe('NoteDefinition', () => {
    it('should create a valid note', () => {
      const note: NoteDefinition = {
        type: 'note',
        target: 'alice',
        text: 'This is a note'
      };
      expect(note.type).toBe('note');
      expect(note.target).toBe('alice');
      expect(note.text).toBe('This is a note');
    });
  });

  describe('ERDEntity', () => {
    it('should create a valid entity', () => {
      const entity: ERDEntity = {
        type: 'entity',
        id: 'Users',
        attributes: [
          { name: 'id', dataType: 'int', isPrimaryKey: true },
          { name: 'name', dataType: 'string' }
        ]
      };
      expect(entity.type).toBe('entity');
      expect(entity.id).toBe('Users');
      expect(entity.attributes).toHaveLength(2);
      expect(entity.attributes[0].isPrimaryKey).toBe(true);
    });
  });

  describe('ERDAttribute', () => {
    it('should support optional primary key', () => {
      const attr1: ERDAttribute = { name: 'id', isPrimaryKey: true };
      const attr2: ERDAttribute = { name: 'name' };
      expect(attr1.isPrimaryKey).toBe(true);
      expect(attr2.isPrimaryKey).toBeUndefined();
    });

    it('should support data types', () => {
      const attr: ERDAttribute = { name: 'age', dataType: 'int' };
      expect(attr.dataType).toBe('int');
    });
  });

  describe('ERDRelationship', () => {
    it('should create a valid relationship', () => {
      const rel: ERDRelationship = {
        type: 'relationship',
        from: 'Users',
        to: 'Posts',
        cardinality: '||--o{',
        label: 'has many'
      };
      expect(rel.type).toBe('relationship');
      expect(rel.cardinality).toBe('||--o{');
    });
  });

  describe('ClassDefinition', () => {
    it('should create a valid class', () => {
      const cls: ClassDefinition = {
        type: 'class-def',
        id: 'Shape',
        fields: [
          { visibility: '-', name: 'color', type: 'string' }
        ],
        methods: [
          { visibility: '+', name: 'draw', type: 'void' }
        ]
      };
      expect(cls.type).toBe('class-def');
      expect(cls.id).toBe('Shape');
      expect(cls.fields).toHaveLength(1);
      expect(cls.methods).toHaveLength(1);
    });
  });

  describe('ClassMember', () => {
    it('should support visibility modifiers', () => {
      const members: ClassMember[] = [
        { visibility: '+', name: 'publicMethod' },
        { visibility: '-', name: 'privateField' },
        { visibility: '#', name: 'protectedMethod' },
        { visibility: '~', name: 'packageMethod' }
      ];
      expect(members[0].visibility).toBe('+');
      expect(members[1].visibility).toBe('-');
      expect(members[2].visibility).toBe('#');
      expect(members[3].visibility).toBe('~');
    });
  });

  describe('ClassRelationship', () => {
    it('should support all relationship types', () => {
      const relTypes: ClassRelationship['relType'][] = ['--|>', '*--', 'o--', '-->'];
      relTypes.forEach(relType => {
        const rel: ClassRelationship = { type: 'class-rel', from: 'Circle', to: 'Shape', relType };
        expect(rel.relType).toBe(relType);
      });
    });
  });

  describe('VariableDefinition', () => {
    it('should create a valid variable', () => {
      const variable: VariableDefinition = {
        type: 'variable',
        name: 'myColor',
        value: '#ff0000'
      };
      expect(variable.type).toBe('variable');
      expect(variable.name).toBe('myColor');
      expect(variable.value).toBe('#ff0000');
    });
  });

  describe('MixinDefinition', () => {
    it('should create a valid mixin', () => {
      const mixin: MixinDefinition = {
        type: 'mixin',
        name: 'boxStyle',
        styles: {
          fill: '#ffffff',
          stroke: '#000000'
        }
      };
      expect(mixin.type).toBe('mixin');
      expect(mixin.name).toBe('boxStyle');
      expect(mixin.styles.fill).toBe('#ffffff');
    });
  });

  describe('ImportDefinition', () => {
    it('should create a valid import', () => {
      const importDef: ImportDefinition = {
        type: 'import',
        path: './styles.gr'
      };
      expect(importDef.type).toBe('import');
      expect(importDef.path).toBe('./styles.gr');
    });
  });

  describe('C4Element', () => {
    it('should create a valid C4 person', () => {
      const element: C4Element = {
        type: 'c4-element',
        c4Type: 'person',
        id: 'customer',
        label: 'Customer',
        description: 'A customer using the system'
      };
      expect(element.c4Type).toBe('person');
      expect(element.label).toBe('Customer');
    });

    it('should support all C4 types', () => {
      const types: C4Element['c4Type'][] = ['person', 'system', 'container', 'component'];
      types.forEach(c4Type => {
        const el: C4Element = { type: 'c4-element', c4Type, id: 'test', label: 'Test' };
        expect(el.c4Type).toBe(c4Type);
      });
    });
  });

  describe('C4Boundary', () => {
    it('should create a valid C4 boundary', () => {
      const boundary: C4Boundary = {
        type: 'c4-boundary',
        id: 'boundary1',
        label: 'System Boundary',
        children: []
      };
      expect(boundary.type).toBe('c4-boundary');
      expect(boundary.label).toBe('System Boundary');
    });
  });

  describe('GanttTask', () => {
    it('should create a valid gantt task', () => {
      const task: GanttTask = {
        type: 'gantt-task',
        id: 'task1',
        label: 'Implementation',
        start: '2024-01-01',
        duration: '5d',
        dependencies: ['task0']
      };
      expect(task.type).toBe('gantt-task');
      expect(task.duration).toBe('5d');
      expect(task.dependencies).toContain('task0');
    });
  });

  describe('GanttMilestone', () => {
    it('should create a valid gantt milestone', () => {
      const milestone: GanttMilestone = {
        type: 'gantt-milestone',
        id: 'milestone1',
        label: 'Beta Release',
        at: '2024-02-01'
      };
      expect(milestone.type).toBe('gantt-milestone');
      expect(milestone.at).toBe('2024-02-01');
    });
  });

  describe('MindMapNode', () => {
    it('should create a valid mind map node', () => {
      const node: MindMapNode = {
        type: 'mindmap-node',
        id: 'root',
        label: 'Central Topic',
        children: [
          { type: 'mindmap-node', id: 'child1', label: 'Branch 1' }
        ]
      };
      expect(node.type).toBe('mindmap-node');
      expect(node.children).toHaveLength(1);
    });

    it('should support nested children', () => {
      const node: MindMapNode = {
        type: 'mindmap-node',
        id: 'root',
        label: 'Root',
        children: [
          {
            type: 'mindmap-node',
            id: 'level1',
            label: 'Level 1',
            children: [
              { type: 'mindmap-node', id: 'level2', label: 'Level 2' }
            ]
          }
        ]
      };
      expect(node.children![0].children).toHaveLength(1);
    });
  });
});
