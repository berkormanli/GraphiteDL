// Command extract prints JSON metadata about the structs and interfaces declared in
// the given Go files. It is used by the Graphite autodoc plugin.
package main

import (
	"encoding/json"
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"go/types"
	"os"
	"sort"
	"strings"
)

type FieldInfo struct {
	Name       string `json:"name"`
	Type       string `json:"type"`
	Visibility string `json:"visibility"`
}

type MethodInfo struct {
	Name       string `json:"name"`
	Parameters string `json:"parameters"`
	Returns    string `json:"returns"`
	Visibility string `json:"visibility"`
	Pointer    bool   `json:"pointer"`
}

type TypeInfo struct {
	Name     string       `json:"name"`
	Kind     string       `json:"kind"` // struct | interface
	Doc      string       `json:"doc"`
	Fields   []FieldInfo  `json:"fields"`
	Methods  []MethodInfo `json:"methods"`
	Embedded []string     `json:"embedded"`
	pos      token.Pos
	file     string
}

func visibility(name string) string {
	if ast.IsExported(name) {
		return "+"
	}
	return "-"
}

func fieldList(fl *ast.FieldList) string {
	if fl == nil {
		return ""
	}
	parts := []string{}
	for _, f := range fl.List {
		t := types.ExprString(f.Type)
		if len(f.Names) == 0 {
			parts = append(parts, t)
			continue
		}
		for _, n := range f.Names {
			parts = append(parts, n.Name+" "+t)
		}
	}
	return strings.Join(parts, ", ")
}

func results(fl *ast.FieldList) string {
	if fl == nil || len(fl.List) == 0 {
		return ""
	}
	if len(fl.List) == 1 && len(fl.List[0].Names) <= 1 {
		return types.ExprString(fl.List[0].Type)
	}
	return "(" + fieldList(fl) + ")"
}

func embeddedName(expr ast.Expr) string {
	switch t := expr.(type) {
	case *ast.Ident:
		return t.Name
	case *ast.StarExpr:
		return embeddedName(t.X)
	case *ast.SelectorExpr:
		return t.Sel.Name
	case *ast.IndexExpr:
		return embeddedName(t.X)
	}
	return ""
}

func receiverName(expr ast.Expr) (string, bool) {
	switch t := expr.(type) {
	case *ast.Ident:
		return t.Name, false
	case *ast.StarExpr:
		name, _ := receiverName(t.X)
		return name, true
	case *ast.IndexExpr:
		return receiverName(t.X)
	case *ast.IndexListExpr:
		return receiverName(t.X)
	}
	return "", false
}

func main() {
	if len(os.Args) < 2 {
		fmt.Fprintln(os.Stderr, "Usage: extract <file.go>...")
		os.Exit(1)
	}

	fset := token.NewFileSet()
	infos := map[string]*TypeInfo{}
	var files []*ast.File

	// Pass 1: type declarations
	for _, path := range os.Args[1:] {
		file, err := parser.ParseFile(fset, path, nil, parser.ParseComments)
		if err != nil {
			fmt.Fprintf(os.Stderr, "Error parsing %s: %v\n", path, err)
			os.Exit(1)
		}
		files = append(files, file)
		for _, decl := range file.Decls {
			gd, ok := decl.(*ast.GenDecl)
			if !ok || gd.Tok != token.TYPE {
				continue
			}
			for _, spec := range gd.Specs {
				ts := spec.(*ast.TypeSpec)
				doc := ""
				if ts.Doc != nil {
					doc = strings.TrimSpace(ts.Doc.Text())
				} else if gd.Doc != nil && len(gd.Specs) == 1 {
					doc = strings.TrimSpace(gd.Doc.Text())
				}
				info := &TypeInfo{Name: ts.Name.Name, Doc: doc, pos: ts.Pos(), file: path, Fields: []FieldInfo{}, Methods: []MethodInfo{}, Embedded: []string{}}
				switch t := ts.Type.(type) {
				case *ast.StructType:
					info.Kind = "struct"
					for _, f := range t.Fields.List {
						if len(f.Names) == 0 {
							if name := embeddedName(f.Type); name != "" {
								info.Embedded = append(info.Embedded, name)
							}
							continue
						}
						for _, n := range f.Names {
							info.Fields = append(info.Fields, FieldInfo{Name: n.Name, Type: types.ExprString(f.Type), Visibility: visibility(n.Name)})
						}
					}
				case *ast.InterfaceType:
					info.Kind = "interface"
					for _, m := range t.Methods.List {
						fn, ok := m.Type.(*ast.FuncType)
						if !ok {
							if name := embeddedName(m.Type); name != "" {
								info.Embedded = append(info.Embedded, name)
							}
							continue
						}
						for _, n := range m.Names {
							info.Methods = append(info.Methods, MethodInfo{Name: n.Name, Parameters: fieldList(fn.Params), Returns: results(fn.Results), Visibility: visibility(n.Name)})
						}
					}
				default:
					continue
				}
				infos[info.Name] = info
			}
		}
	}

	// Pass 2: methods (receivers may be declared before or after the type)
	for _, file := range files {
		for _, decl := range file.Decls {
			fd, ok := decl.(*ast.FuncDecl)
			if !ok || fd.Recv == nil || len(fd.Recv.List) == 0 {
				continue
			}
			name, pointer := receiverName(fd.Recv.List[0].Type)
			info, ok := infos[name]
			if !ok {
				continue
			}
			info.Methods = append(info.Methods, MethodInfo{
				Name:       fd.Name.Name,
				Parameters: fieldList(fd.Type.Params),
				Returns:    results(fd.Type.Results),
				Visibility: visibility(fd.Name.Name),
				Pointer:    pointer,
			})
		}
	}

	result := make([]*TypeInfo, 0, len(infos))
	for _, info := range infos {
		result = append(result, info)
	}
	sort.Slice(result, func(i, j int) bool {
		if result[i].file != result[j].file {
			return result[i].file < result[j].file
		}
		return result[i].pos < result[j].pos
	})

	data, _ := json.MarshalIndent(result, "", "  ")
	fmt.Println(string(data))
}
